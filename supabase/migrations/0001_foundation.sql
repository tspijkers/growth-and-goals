-- Creator Tracker: foundation schema
-- Run once in the Supabase SQL editor (or with `supabase db push`).
--
-- Every table holds one user's rows only. Row-level security makes sure a
-- signed-in user can reach their own rows and nothing else. Pro status can
-- only be changed by the server (payment webhook or a Pro code).

-- ---------------------------------------------------------------------------
-- Profiles: one per user, created automatically at sign-up
-- ---------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text not null,
  currency         text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  tax_rate         numeric(5, 2) not null default 0 check (tax_rate between 0 and 100),
  is_pro           boolean not null default false,
  pro_since        timestamptz,
  pro_source       text check (pro_source in ('payment', 'code')),
  marketing_opt_in boolean not null default false,
  created_at       timestamptz not null default now()
);

-- New sign-up -> profile row. The opt-in comes from the sign-in form
-- (signInWithOtp options.data.marketing_opt_in).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, marketing_opt_in)
  values (
    new.id,
    new.email,
    coalesce((new.raw_user_meta_data ->> 'marketing_opt_in')::boolean, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- What a user tracks
-- ---------------------------------------------------------------------------
create table public.platforms (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform     text not null check (length(platform) between 1 and 40),
  account_name text not null check (length(account_name) between 1 and 80),
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  unique (id, user_id)
);

create table public.streams (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (length(name) between 1 and 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name         text not null check (length(name) between 1 and 80),
  price        numeric(14, 2) not null check (price >= 0),
  image_path   text,
  sort_order   int not null default 0,
  bought_on    date,
  bought_price numeric(14, 2) check (bought_price >= 0),
  created_at   timestamptz not null default now()
);

-- A month the user logged. `month` is always the 1st (e.g. 2027-01-01).
create table public.months (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  month      date not null check (extract(day from month) = 1),
  created_at timestamptz not null default now(),
  unique (user_id, month),
  unique (id, user_id)
);

-- The composite foreign keys make sure a stat row can only point at the
-- same user's month and platform.
create table public.platform_stats (
  month_id    uuid not null,
  platform_id uuid not null,
  user_id     uuid not null default auth.uid(),
  followers   bigint check (followers >= 0),
  views       bigint check (views >= 0),
  primary key (month_id, platform_id),
  foreign key (month_id, user_id) references public.months (id, user_id) on delete cascade,
  foreign key (platform_id, user_id) references public.platforms (id, user_id) on delete cascade
);

create table public.stream_income (
  month_id  uuid not null,
  stream_id uuid not null,
  user_id   uuid not null default auth.uid(),
  amount    numeric(14, 2) not null default 0 check (amount >= 0),
  primary key (month_id, stream_id),
  foreign key (month_id, user_id) references public.months (id, user_id) on delete cascade,
  foreign key (stream_id, user_id) references public.streams (id, user_id) on delete cascade
);

-- $19 purchases, written only by the payment webhook (Phase 4).
create table public.payments (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references public.profiles (id) on delete cascade,
  provider text not null,
  order_id text not null unique,
  amount   numeric(10, 2) not null,
  currency text not null,
  paid_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Pro codes (giveaways). Users never read these tables directly.
-- ---------------------------------------------------------------------------
create table public.promo_codes (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code = upper(code)),
  max_uses   int not null default 1 check (max_uses >= 1),
  times_used int not null default 0,
  expires_at timestamptz,
  note       text,
  created_at timestamptz not null default now()
);

create table public.code_redemptions (
  id          uuid primary key default gen_random_uuid(),
  code_id     uuid not null references public.promo_codes (id),
  user_id     uuid references public.profiles (id) on delete set null,
  email       text not null,
  redeemed_at timestamptz not null default now()
);

create table public.redeem_attempts (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index redeem_attempts_user_time on public.redeem_attempts (user_id, attempted_at);

-- ---------------------------------------------------------------------------
-- Who may touch what
-- ---------------------------------------------------------------------------
-- Supabase grants everything on new tables to anon and authenticated by
-- default. Take it all back, then give back only what the app needs.
revoke all on all tables in schema public from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (currency, tax_rate, marketing_opt_in) on public.profiles to authenticated;

grant select, insert, update, delete on
  public.platforms, public.streams, public.goals, public.months,
  public.platform_stats, public.stream_income
  to authenticated;

grant select on public.payments to authenticated;

alter table public.profiles         enable row level security;
alter table public.platforms        enable row level security;
alter table public.streams          enable row level security;
alter table public.goals            enable row level security;
alter table public.months           enable row level security;
alter table public.platform_stats   enable row level security;
alter table public.stream_income    enable row level security;
alter table public.payments         enable row level security;
alter table public.promo_codes      enable row level security;
alter table public.code_redemptions enable row level security;
alter table public.redeem_attempts  enable row level security;

create policy "own profile" on public.profiles
  for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "own rows" on public.platforms
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.streams
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.goals
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.months
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.platform_stats
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.stream_income
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.payments
  for select to authenticated
  using (user_id = (select auth.uid()));
-- promo_codes, code_redemptions, redeem_attempts: no policies = no access.

-- ---------------------------------------------------------------------------
-- Free plan limits, enforced in the database
-- ---------------------------------------------------------------------------
-- Free: 1 platform, 3 revenue streams, 1 open goal without a picture.
-- (Showing only the last 3 months is done in the app: older months stay
-- stored and appear again after upgrading.)
create function public.enforce_free_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pro boolean;
  n   int;
begin
  select is_pro into pro from public.profiles where id = new.user_id;
  if coalesce(pro, false) then
    return new;
  end if;

  -- Nested ifs: PL/pgSQL doesn't short-circuit, and only goals have image_path.
  if tg_table_name = 'goals' then
    if new.image_path is not null then
      raise exception 'free_limit:goal_picture' using errcode = 'P0001',
        hint = 'Goal pictures are a Pro feature.';
    end if;
  end if;

  if tg_op = 'INSERT' then
    if tg_table_name = 'platforms' then
      select count(*) into n from public.platforms where user_id = new.user_id;
      if n >= 1 then
        raise exception 'free_limit:platforms' using errcode = 'P0001',
          hint = 'Free accounts track 1 platform.';
      end if;
    elsif tg_table_name = 'streams' then
      select count(*) into n from public.streams where user_id = new.user_id;
      if n >= 3 then
        raise exception 'free_limit:streams' using errcode = 'P0001',
          hint = 'Free accounts track up to 3 revenue streams.';
      end if;
    elsif tg_table_name = 'goals' then
      -- Bought goals don't count: once the free goal is bought, a new one can be set.
      select count(*) into n from public.goals where user_id = new.user_id and bought_on is null;
      if n >= 1 then
        raise exception 'free_limit:goals' using errcode = 'P0001',
          hint = 'Free accounts have 1 goal.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger free_limits before insert on public.platforms
  for each row execute function public.enforce_free_limits();
create trigger free_limits before insert on public.streams
  for each row execute function public.enforce_free_limits();
create trigger free_limits before insert or update on public.goals
  for each row execute function public.enforce_free_limits();

-- ---------------------------------------------------------------------------
-- Redeem a Pro code (called from the app: supabase.rpc('redeem_pro_code'))
-- Returns: 'ok' | 'already_pro' | 'invalid_code' | 'too_many_attempts'
-- ---------------------------------------------------------------------------
create function public.redeem_pro_code(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  prof  public.profiles;
  c     public.promo_codes;
  fails int;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select * into prof from public.profiles where id = uid;
  if prof.is_pro then
    return 'already_pro';
  end if;

  -- 5 wrong tries per hour per account, so codes can't be guessed.
  select count(*) into fails
  from public.redeem_attempts
  where user_id = uid and not success and attempted_at > now() - interval '1 hour';
  if fails >= 5 then
    return 'too_many_attempts';
  end if;

  select * into c
  from public.promo_codes
  where code = upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'))
  for update;

  if not found
     or c.times_used >= c.max_uses
     or (c.expires_at is not null and c.expires_at < now()) then
    insert into public.redeem_attempts (user_id, success) values (uid, false);
    return 'invalid_code';
  end if;

  update public.promo_codes set times_used = times_used + 1 where id = c.id;
  insert into public.code_redemptions (code_id, user_id, email) values (c.id, uid, prof.email);
  update public.profiles
     set is_pro = true, pro_since = now(), pro_source = 'code'
   where id = uid;
  insert into public.redeem_attempts (user_id, success) values (uid, true);
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- Make Pro codes (run by you in the SQL editor, never by users)
--   select public.create_pro_code();                               -- 1 use
--   select public.create_pro_code(50, now() + interval '30 days', 'Video shout-out');
-- ---------------------------------------------------------------------------
create function public.create_pro_code(
  p_max_uses   int default 1,
  p_expires_at timestamptz default null,
  p_note       text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- No 0/O, 1/I/L, so codes are easy to read out loud and type.
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  body  text;
  i     int;
begin
  loop
    -- gen_random_uuid() draws from a secure random source.
    bytes := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
    body := '';
    for i in 0..7 loop
      body := body || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    body := 'PRO-' || substr(body, 1, 4) || '-' || substr(body, 5, 4);
    exit when not exists (select 1 from public.promo_codes where code = body);
  end loop;

  insert into public.promo_codes (code, max_uses, expires_at, note)
  values (body, p_max_uses, p_expires_at, p_note);
  return body;
end;
$$;

-- ---------------------------------------------------------------------------
-- Delete my account: removes the login and, by cascade, every row.
-- ---------------------------------------------------------------------------
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- Functions are callable by everyone by default. Lock them down.
revoke execute on function public.handle_new_user()                       from public, anon, authenticated;
revoke execute on function public.enforce_free_limits()                   from public, anon, authenticated;
revoke execute on function public.create_pro_code(int, timestamptz, text) from public, anon, authenticated;
revoke execute on function public.redeem_pro_code(text)                   from public, anon;
revoke execute on function public.delete_my_account()                     from public, anon;
grant  execute on function public.redeem_pro_code(text)                   to authenticated;
grant  execute on function public.delete_my_account()                     to authenticated;
