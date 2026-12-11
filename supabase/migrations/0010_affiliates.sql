-- Growth, Income & Goals: affiliate program.
-- Run once in the Supabase SQL editor, after 0009_goal_pictures.sql.
--
-- How it works:
--  * Anyone can join from Settings: they give a name, PayPal email and country
--    and accept the affiliate terms. They get a referral link (?ref=CODE).
--  * Someone who opens that link and creates an account is linked to them
--    (claim_referral, only for a brand-new account, never yourself).
--  * When that person buys Pro, record_payment adds a $10 commission.
--    It can be paid out 30 days later (after the refund window).
--    A refund before payout cancels it.
--  * You (is_admin) see who is owed in the app and mark payouts as paid.
--    Payout and tax details never leave this table except to admins.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
alter table public.profiles add column referred_by uuid references public.profiles (id) on delete set null;
alter table public.profiles add column referred_at timestamptz;
alter table public.profiles add column is_admin boolean not null default false;
-- None of these get a user grant: users can't set them on their own.

create table public.affiliates (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  code           text not null unique check (code ~ '^[a-z0-9]{6,12}$'),
  payout_name    text not null check (length(payout_name) between 2 and 100),
  payout_email   text not null check (payout_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  country        text not null check (country ~ '^[A-Z]{2}$'),
  terms_accepted timestamptz not null default now(),
  tax_form_at    timestamptz,          -- set by you when a W-9 / W-8BEN is on file
  created_at     timestamptz not null default now()
);

create table public.affiliate_payouts (
  id           uuid primary key default gen_random_uuid(),
  affiliate_id uuid references public.affiliates (user_id) on delete set null,
  paid_to      text not null,          -- the PayPal email at the time, kept for your records
  amount       numeric(10, 2) not null check (amount > 0),
  reference    text,                   -- e.g. the PayPal transaction ID
  paid_at      timestamptz not null default now()
);

create table public.commissions (
  id           uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.affiliates (user_id) on delete cascade,
  buyer_id     uuid references public.profiles (id) on delete set null,
  order_id     text not null unique,
  amount       numeric(10, 2) not null,
  status       text not null default 'earned' check (status in ('earned', 'paid', 'void')),
  payout_id    uuid references public.affiliate_payouts (id) on delete set null,
  created_at   timestamptz not null default now()
);

revoke all on public.affiliates, public.affiliate_payouts, public.commissions from anon, authenticated;
grant select on public.affiliates to authenticated;
grant update (payout_name, payout_email, country) on public.affiliates to authenticated;
alter table public.affiliates        enable row level security;
alter table public.affiliate_payouts enable row level security;
alter table public.commissions       enable row level security;
create policy "own affiliate row" on public.affiliates
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- For users
-- ---------------------------------------------------------------------------

-- Join the program (or update your details). Returns your code.
create function public.join_affiliates(p_name text, p_email text, p_country text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  c    text;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select code into c from public.affiliates where user_id = uid;
  if c is not null then
    update public.affiliates set payout_name = trim(p_name), payout_email = lower(trim(p_email)), country = upper(p_country)
     where user_id = uid;
    return c;
  end if;
  loop
    c := substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 8);
    exit when not exists (select 1 from public.affiliates where code = c);
  end loop;
  insert into public.affiliates (user_id, code, payout_name, payout_email, country)
  values (uid, c, trim(p_name), lower(trim(p_email)), upper(p_country));
  return c;
end;
$$;

-- Link a brand-new account to the person whose link they came from.
-- Returns 'ok' | 'unknown' | 'self' | 'already' | 'too_late'.
create function public.claim_referral(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  owner uuid;
  prof  public.profiles;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select user_id into owner from public.affiliates where code = lower(trim(p_code));
  if owner is null then return 'unknown'; end if;
  if owner = uid then return 'self'; end if;
  select * into prof from public.profiles where id = uid;
  if prof.referred_by is not null then return 'already'; end if;
  -- Only accounts made in the last day, and not already Pro.
  if prof.created_at < now() - interval '1 day' or prof.is_pro then return 'too_late'; end if;
  update public.profiles set referred_by = owner, referred_at = now() where id = uid;
  return 'ok';
end;
$$;

-- Your numbers for the Settings page.
create function public.my_affiliate()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when a.user_id is null then null else jsonb_build_object(
    'code', a.code, 'payout_name', a.payout_name, 'payout_email', a.payout_email, 'country', a.country,
    'signups', (select count(*) from public.profiles p where p.referred_by = a.user_id),
    'sales',   (select count(*) from public.commissions c where c.affiliate_id = a.user_id and c.status <> 'void'),
    'waiting', (select coalesce(sum(amount), 0) from public.commissions c where c.affiliate_id = a.user_id and c.status = 'earned' and c.created_at > now() - interval '30 days'),
    'ready',   (select coalesce(sum(amount), 0) from public.commissions c where c.affiliate_id = a.user_id and c.status = 'earned' and c.created_at <= now() - interval '30 days'),
    'paid',    (select coalesce(sum(amount), 0) from public.commissions c where c.affiliate_id = a.user_id and c.status = 'paid')
  ) end
  from (select auth.uid() as uid) me
  left join public.affiliates a on a.user_id = me.uid;
$$;

-- ---------------------------------------------------------------------------
-- Payments (called by the stripe-webhook function)
-- ---------------------------------------------------------------------------
create or replace function public.record_payment(p_user uuid, p_order text, p_amount numeric, p_currency text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  ref uuid;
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
   where id = p_user
  returning referred_by into ref;
  -- $10 to the person who referred them (if they are still in the program).
  if ref is not null and ref <> p_user and exists (select 1 from public.affiliates where user_id = ref) then
    insert into public.commissions (affiliate_id, buyer_id, order_id, amount)
    values (ref, p_user, p_order, 10)
    on conflict (order_id) do nothing;
  end if;
  return 'ok';
end;
$$;

create or replace function public.refund_payment(p_order text)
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
  -- No commission on a refunded sale (unless it was already paid out).
  update public.commissions set status = 'void' where order_id = p_order and status = 'earned';
  if not exists (select 1 from public.payments where user_id = uid and refunded_at is null) then
    update public.profiles
       set is_pro = false, pro_since = null, pro_source = null
     where id = uid and pro_source = 'payment';
  end if;
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- For you (profiles.is_admin = true)
-- ---------------------------------------------------------------------------
create function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'not_admin' using errcode = '42501';
  end if;
end;
$$;

-- Everyone in the program, what they are owed now and what they earned this year.
create function public.admin_affiliates()
returns table (
  user_id uuid, account_email text, payout_name text, payout_email text, country text,
  ready numeric, waiting numeric, paid_this_year numeric, earned_this_year numeric,
  sales bigint, tax_form_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select a.user_id, p.email, a.payout_name, a.payout_email, a.country,
    coalesce(sum(c.amount) filter (where c.status = 'earned' and c.created_at <= now() - interval '30 days'), 0),
    coalesce(sum(c.amount) filter (where c.status = 'earned' and c.created_at >  now() - interval '30 days'), 0),
    coalesce((select sum(x.amount) from public.affiliate_payouts x where x.affiliate_id = a.user_id and x.paid_at >= date_trunc('year', now())), 0),
    coalesce(sum(c.amount) filter (where c.status <> 'void' and c.created_at >= date_trunc('year', now())), 0),
    count(c.id) filter (where c.status <> 'void'),
    a.tax_form_at
  from public.affiliates a
  join public.profiles p on p.id = a.user_id
  left join public.commissions c on c.affiliate_id = a.user_id
  group by a.user_id, p.email
  order by 6 desc, 9 desc;
end;
$$;

-- Record that you paid someone everything that is ready. Returns the amount.
create function public.admin_mark_paid(p_affiliate uuid, p_reference text)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  total numeric;
  pid   uuid;
  email text;
begin
  perform public.require_admin();
  select coalesce(sum(amount), 0) into total from public.commissions
   where affiliate_id = p_affiliate and status = 'earned' and created_at <= now() - interval '30 days';
  if total <= 0 then
    raise exception 'nothing_due' using errcode = 'P0001';
  end if;
  select payout_email into email from public.affiliates where user_id = p_affiliate;
  insert into public.affiliate_payouts (affiliate_id, paid_to, amount, reference)
  values (p_affiliate, email, total, nullif(trim(p_reference), ''))
  returning id into pid;
  update public.commissions set status = 'paid', payout_id = pid
   where affiliate_id = p_affiliate and status = 'earned' and created_at <= now() - interval '30 days';
  return total;
end;
$$;

-- Note that a tax form (W-9 or W-8BEN) is on file, or clear it.
create function public.admin_set_tax_form(p_affiliate uuid, p_on_file boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.affiliates set tax_form_at = case when p_on_file then now() end where user_id = p_affiliate;
end;
$$;

revoke execute on function public.join_affiliates(text, text, text), public.claim_referral(text), public.my_affiliate(),
  public.require_admin(), public.admin_affiliates(), public.admin_mark_paid(uuid, text), public.admin_set_tax_form(uuid, boolean)
  from public, anon;
grant execute on function public.join_affiliates(text, text, text), public.claim_referral(text), public.my_affiliate(),
  public.admin_affiliates(), public.admin_mark_paid(uuid, text), public.admin_set_tax_form(uuid, boolean)
  to authenticated;
revoke execute on function public.record_payment(uuid, text, numeric, text) from public, anon, authenticated;
revoke execute on function public.refund_payment(text)                      from public, anon, authenticated;
grant  execute on function public.record_payment(uuid, text, numeric, text) to service_role;
grant  execute on function public.refund_payment(text)                      to service_role;
