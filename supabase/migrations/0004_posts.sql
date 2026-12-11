-- Growth, Income & Goals: posts published per platform each month.
-- Run once in the Supabase SQL editor, after 0003_goal_modes.sql.
alter table public.platform_stats
  add column posts integer check (posts >= 0);
