-- Growth, Income & Goals: paid brand deals count as income.
-- Run once in the Supabase SQL editor, after 0010_affiliates.sql.
--
-- When a deal is marked paid, the app adds it to a revenue stream:
--   * stream_id: which revenue stream it counts toward (your own streams only)
--   * in_income: true once it has been added to that month's income. While
--     false, the app fills it in when you log that month.

alter table public.deals add column stream_id uuid;
alter table public.deals add column in_income boolean not null default false;
alter table public.deals add constraint deals_stream_own
  foreign key (stream_id, user_id) references public.streams (id, user_id) on delete set null (stream_id);
