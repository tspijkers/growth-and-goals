-- Growth, Income & Goals: Pro codes for giveaways
--
-- How to use: Supabase > SQL Editor > New query. Copy ONE block below,
-- change the numbers or note if you like, and click Run.
-- The new code shows up in the results, like PRO-ABCD-EFGH.
--
-- The three settings, in order:
--   1. How many people can use the code (1 = one person)
--   2. When it expires (null = never; now() + interval '7 days' = in a week)
--   3. A note for yourself (only you see it)
--
-- People enter the code in Settings > "Have a Pro code?" and Pro turns on.


-- One code for one person (e.g. a giveaway winner)
select public.create_pro_code(1, null, 'Giveaway winner');


-- One code many people can use: 50 uses, valid for 30 days
select public.create_pro_code(50, now() + interval '30 days', 'Video shout-out');


-- 10 separate single-use codes at once
select public.create_pro_code(1, null, 'Batch for giveaway') as code
from generate_series(1, 10);


-- See all codes and how often they were used
select code, times_used, max_uses, expires_at, note, created_at
from public.promo_codes
order by created_at desc;


-- See who used which code
select r.redeemed_at, c.code, r.email, c.note
from public.code_redemptions r
join public.promo_codes c on c.id = r.code_id
order by r.redeemed_at desc;


-- Switch off a code early (replace the code)
update public.promo_codes set expires_at = now() where code = 'PRO-ABCD-EFGH';
