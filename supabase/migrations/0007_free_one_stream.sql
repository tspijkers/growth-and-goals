-- Growth, Income & Goals: the free plan tracks 1 revenue stream (was 3).
-- Run once in the Supabase SQL editor, after 0006_reminders.sql.
--
-- Only adding a new stream is checked, so free accounts that already have
-- 2 or 3 streams keep them; they just can't add another.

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
      if n >= 1 then
        raise exception 'free_limit:streams' using errcode = 'P0001',
          hint = 'Free accounts track 1 revenue stream.';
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
