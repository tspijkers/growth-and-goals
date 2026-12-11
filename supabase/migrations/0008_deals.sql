-- Growth, Income & Goals: brand-deal log (Pro). Who owes you what, and when.
-- Run once in the Supabase SQL editor, after 0007_free_one_stream.sql.

create table public.deals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  brand      text not null check (length(brand) between 1 and 80),
  amount     numeric(14, 2) not null check (amount >= 0),
  agreed_on  date not null default current_date,
  due_on     date,
  paid_on    date,
  note       text check (length(note) <= 300),
  created_at timestamptz not null default now()
);
create index deals_user on public.deals (user_id);

grant select, insert, update, delete on public.deals to authenticated;
alter table public.deals enable row level security;
create policy "own rows" on public.deals
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Adding a deal is a Pro feature. Free accounts can still see, edit and
-- delete deals they made while on Pro (for example after a refund).
create function public.deals_need_pro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce((select is_pro from public.profiles where id = new.user_id), false) then
    raise exception 'free_limit:deals' using errcode = 'P0001',
      hint = 'Brand deals are a Pro feature.';
  end if;
  return new;
end;
$$;
revoke execute on function public.deals_need_pro() from public, anon, authenticated;

create trigger deals_need_pro before insert on public.deals
  for each row execute function public.deals_need_pro();
