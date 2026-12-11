-- Growth, Income & Goals: a reminder email on the 1st to log last month.
-- Run once in the Supabase SQL editor, after 0005_payments.sql.
--
-- The "reminders" Edge Function sends the emails. It calls these functions
-- with the service role key; users can only turn reminders on or off.

alter table public.profiles
  add column reminder_opt_in boolean not null default true,
  -- Secret per user for the unsubscribe link in each email.
  add column reminder_token uuid not null default gen_random_uuid() unique,
  -- The last month a reminder was sent for, so a re-run never sends twice.
  add column reminded_for date;

grant update (reminder_opt_in) on public.profiles to authenticated;

-- Who should be reminded to log p_month: reminders on, set up (has a
-- platform or a stream), p_month not logged yet, not reminded for it yet.
create function public.reminder_recipients(p_month date)
returns table (id uuid, email text, token uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.email, p.reminder_token
  from public.profiles p
  where p.reminder_opt_in
    and (p.reminded_for is null or p.reminded_for < p_month)
    and (exists (select 1 from public.platforms x where x.user_id = p.id)
         or exists (select 1 from public.streams x where x.user_id = p.id))
    and not exists (select 1 from public.months m where m.user_id = p.id and m.month = p_month)
  order by p.created_at;
$$;

create function public.mark_reminded(p_ids uuid[], p_month date)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set reminded_for = p_month where id = any (p_ids);
$$;

-- The unsubscribe link: works without signing in. Returns true if the
-- token belonged to someone.
create function public.unsubscribe_reminders(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t uuid;
begin
  begin
    t := p_token::uuid;
  exception when others then
    return false;
  end;
  update public.profiles set reminder_opt_in = false where reminder_token = t;
  return found;
end;
$$;

revoke execute on function public.reminder_recipients(date)       from public, anon, authenticated;
revoke execute on function public.mark_reminded(uuid[], date)     from public, anon, authenticated;
grant  execute on function public.reminder_recipients(date)       to service_role;
grant  execute on function public.mark_reminded(uuid[], date)     to service_role;
revoke execute on function public.unsubscribe_reminders(text)     from public;
grant  execute on function public.unsubscribe_reminders(text)     to anon, authenticated, service_role;
