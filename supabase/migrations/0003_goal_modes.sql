-- Growth, Income & Goals: yearly income goal, and undoing an achieved goal.
-- Run once in the Supabase SQL editor, after 0002_delete_by_email.sql.

-- How someone tracks goals: 'items' (save for things, as before) or
-- 'yearly' (an income target for each calendar year, counted before tax).
alter table public.profiles
  add column goal_mode text not null default 'items' check (goal_mode in ('items', 'yearly')),
  add column yearly_target numeric(14, 2) check (yearly_target >= 0);

grant update (goal_mode, yearly_target) on public.profiles to authenticated;

-- Free plan: undoing an achieved goal must not leave two open goals.
create or replace function public.enforce_free_limits()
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

  -- Undoing an achieved goal makes it open again, so it counts like a new one.
  if tg_op = 'UPDATE' then
    if tg_table_name = 'goals' then
      if old.bought_on is not null and new.bought_on is null then
        select count(*) into n from public.goals
          where user_id = new.user_id and bought_on is null and id <> new.id;
        if n >= 1 then
          raise exception 'free_limit:goals' using errcode = 'P0001',
            hint = 'Free accounts have 1 open goal.';
        end if;
      end if;
    end if;
  end if;

  return new;
end;
$$;
