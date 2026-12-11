-- Growth, Income & Goals: send the reminder email on the 1st of every month.
-- Run once in the Supabase SQL editor, AFTER 0006_reminders.sql and after the
-- "reminders" Edge Function is deployed.
--
-- Before running: replace PASTE-YOUR-CRON-SECRET (it appears twice below) with
-- the exact value of the CRON_SECRET secret.

-- 0. Turn on the two add-ons the schedule needs. Run these two lines first.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1. A test: sends ONE sample email to you right now. Nothing is saved.
--    Select just these lines and click Run, then check your inbox.
select net.http_post(
  url := 'https://azsxzywoejzeltujmray.supabase.co/functions/v1/reminders',
  headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'michela-and-evan-06112016'),
  body := '{"test_to": "hello@tommyspijkers.com"}'::jsonb,
  timeout_milliseconds := 30000
);

-- 2. The schedule: the 1st of each month at 14:00 UTC
--    (9:00 in New York, 15:00 in Amsterdam).
select cron.schedule(
  'monthly-reminders',
  '0 14 1 * *',
  $$ select net.http_post(
       url := 'https://azsxzywoejzeltujmray.supabase.co/functions/v1/reminders',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'michela-and-evan-06112016'),
       body := '{}'::jsonb,
       timeout_milliseconds := 120000
     ) $$
);

-- Useful later:
--   select * from cron.job;                                   -- is it scheduled?
--   select * from cron.job_run_details order by start_time desc limit 5;
--   select status_code, content from net._http_response order by created desc limit 5;  -- what the function answered
--   select cron.unschedule('monthly-reminders');              -- stop the reminders
