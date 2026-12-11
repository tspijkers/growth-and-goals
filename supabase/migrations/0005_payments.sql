-- Growth, Income & Goals: Pro purchases through Stripe (Managed Payments).
-- Run once in the Supabase SQL editor, after 0004_posts.sql.
--
-- The stripe-webhook Edge Function calls these with the service role key.
-- Users can never call them.

alter table public.payments add column refunded_at timestamptz;

-- A paid order: save it and turn on Pro. Safe to call twice for one order.
-- Returns 'ok' | 'duplicate' | 'no_user'.
create function public.record_payment(p_user uuid, p_order text, p_amount numeric, p_currency text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = p_user) then
    return 'no_user';
  end if;
  insert into public.payments (user_id, provider, order_id, amount, currency)
  values (p_user, 'stripe', p_order, p_amount, upper(p_currency))
  on conflict (order_id) do nothing;
  if not found then
    return 'duplicate';
  end if;
  update public.profiles
     set is_pro = true,
         pro_since = coalesce(pro_since, now()),
         pro_source = case when is_pro and pro_source = 'code' then 'code' else 'payment' end
   where id = p_user;
  return 'ok';
end;
$$;

-- A refunded order: mark it, and turn Pro off if it came from that purchase
-- and no other paid order is left. Pro from a giveaway code stays.
-- Returns 'ok' | 'unknown_order'.
create function public.refund_payment(p_order text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  update public.payments set refunded_at = coalesce(refunded_at, now())
   where order_id = p_order
  returning user_id into uid;
  if uid is null then
    return 'unknown_order';
  end if;
  if not exists (select 1 from public.payments where user_id = uid and refunded_at is null) then
    update public.profiles
       set is_pro = false, pro_since = null, pro_source = null
     where id = uid and pro_source = 'payment';
  end if;
  return 'ok';
end;
$$;

revoke execute on function public.record_payment(uuid, text, numeric, text) from public, anon, authenticated;
revoke execute on function public.refund_payment(text)                      from public, anon, authenticated;
grant  execute on function public.record_payment(uuid, text, numeric, text) to service_role;
grant  execute on function public.refund_payment(text)                      to service_role;
