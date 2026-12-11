-- Growth and Goals: delete an account only after an emailed link is clicked.
-- Run once in the Supabase SQL editor, after 0001_foundation.sql.
--
-- 1. In Settings the user asks to delete: request_account_deletion() stamps
--    the time, and the app emails them a sign-in link.
-- 2. The link signs them in again. Only a sign-in that happened AFTER the
--    request, within an hour, lets delete_my_account() remove the account.

alter table public.profiles add column delete_requested_at timestamptz;

create function public.request_account_deletion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  update public.profiles set delete_requested_at = now() where id = auth.uid();
end;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid       uuid := auth.uid();
  requested timestamptz;
  signed_in bigint;
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select delete_requested_at into requested from public.profiles where id = uid;
  if requested is null or requested < now() - interval '1 hour' then
    raise exception 'delete_not_requested' using errcode = 'P0001';
  end if;

  -- When this session signed in by email link (Supabase records it in "amr").
  select max((a ->> 'timestamp')::bigint) into signed_in
  from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a
  where a ->> 'method' in ('otp', 'magiclink');

  if signed_in is null or to_timestamp(signed_in) < requested then
    raise exception 'delete_link_not_used' using errcode = 'P0001';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.request_account_deletion() from public, anon;
grant  execute on function public.request_account_deletion() to authenticated;
revoke execute on function public.delete_my_account()        from public, anon;
grant  execute on function public.delete_my_account()        to authenticated;
