# Growth, Income & Goals

A tracker where creators log their monthly platform stats and income by hand and fund their goals with after-tax money. Free to use, with a one-time $49 Pro upgrade ($39 through an affiliate link) or a Pro code.

## What's here

| Path | What it is |
|---|---|
| `supabase/migrations/0001_foundation.sql` | All tables, security rules, free-plan limits, Pro codes, delete account |
| `docs/` | The website (served by GitHub Pages at track.tommyspijkers.com). `docs/index.html` is the sign-in page: login link by email, account status, Pro code box |
| `docs/app.js`, `docs/styles.css` | The app: setup, dashboard, log a month, goals, settings |
| `supabase/migrations/0005_payments.sql` | Pro purchases and refunds from Stripe |
| `supabase/migrations/0006_reminders.sql` | Monthly reminder email: on/off per user, who is due, unsubscribe link |
| `supabase/migrations/0007_free_one_stream.sql` | Free plan: 1 revenue stream (accounts that already have more keep them) |
| `supabase/migrations/0008_deals.sql` | Brand-deal log (Pro): brand, amount, due date, paid date |
| `supabase/migrations/0009_goal_pictures.sql` | Private Storage bucket for goal pictures (Pro upload, owner-only access) |
| `supabase/migrations/0010_affiliates.sql` | Affiliate program: referral codes, $10 commissions (payable after 30 days, cancelled by refunds), payout list for admins |
| `supabase/migrations/0011_deal_income.sql` | Paid brand deals count as income: which revenue stream a deal goes to, and whether it's in that month yet |
| `docs/manifest.webmanifest`, `docs/sw.js`, `docs/icons/` | Lets people add the app to their phone's home screen; `sw.js` only shows an offline note and saves nothing |
| `supabase/functions/reminders/index.ts` | Sends the reminder on the 1st to everyone who hasn't logged last month. Turn off "Verify JWT"; secrets `RESEND_API_KEY`, `CRON_SECRET` |
| `supabase/reminders-schedule.sql` | Schedules the reminder for the 1st of each month, plus a one-off test email |
| `supabase/functions/stripe-webhook/index.ts` | Turns on Pro after a paid Stripe checkout; off after a full refund |
| `supabase/migrations/0004_posts.sql` | Posts published per platform each month |
| `supabase/migrations/0003_goal_modes.sql` | Yearly income goal, and undoing an achieved goal |
| `supabase/migrations/0002_delete_by_email.sql` | Account deletion only after an emailed link is clicked |
| `tests/ui/` | Click through the app with a stand-in database: run `tests/ui/build.sh`, then open `tests/ui/index.html` through a local server |
| `supabase/functions/feedback/index.ts` | Emails feature requests from the app to you through Resend. Deploy it in Supabase (Edge Functions), name it `feedback`, turn off "Verify JWT" (it checks the login itself), and set the secrets `RESEND_API_KEY` and `FEEDBACK_TO` |
| `scripts/bump-version.sh` | Run before each publish: tags the style and code files with a new version so browsers don't show a stale mix |
| `docs/config.js` | Your Supabase URL and anon key go here |
| `tests/schema.test.mjs` | 24 checks of the database rules, run in a local Postgres (`npm install`, then `npm test`) |

## Setup: steps only you can do

These need your own accounts, so they're done by you. Each takes a few minutes.

### 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a new project (free plan). Pick the region closest to most of your audience.
2. Open **SQL Editor**, paste in all of `supabase/migrations/0001_foundation.sql` and click **Run**. Then do the same with `0002_delete_by_email.sql` `0003_goal_modes.sql`, `0004_posts.sql`, `0005_payments.sql`, `0006_reminders.sql`, `0007_free_one_stream.sql`, `0008_deals.sql`, `0009_goal_pictures.sql`, `0010_affiliates.sql` and `0011_deal_income.sql`. To see affiliate payouts, mark your own account as admin: `update profiles set is_admin = true where email = 'you@example.com';`
3. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `docs/config.js`. (The anon key is safe to publish; the security rules protect the data. Never put the `service_role` key in the page.)
4. Open **Authentication → URL Configuration**:
   - **Site URL:** where the app lives. For testing: `http://localhost:8765/creator-tracker/docs/index.html`
   - **Redirect URLs:** add the same address (and later your real domain).

You can test sign-in now. Supabase's built-in email sends only a few emails an hour, which is enough for testing.

### 2. Test it

1. Open the page, enter your email and click **Email me a login link**.
2. Open the link from your email. The page shows your account on the Free plan.
3. In Supabase, **Table Editor → profiles** now has your row.
4. In the **SQL Editor**, run `select public.create_pro_code();` and copy the code it returns.
5. Enter that code in the **Have a Pro code?** box. Your plan switches to Pro.

### 3. Connect Resend (before real users)

Needs your domain, so do this once the product name is chosen.

1. Sign up at [resend.com](https://resend.com), add your domain under **Domains**, and add the DNS records it shows at your domain registrar. Wait until it says **Verified**.
2. Create an **API key** (sending access).
3. In Supabase, **Authentication → Emails → SMTP Settings**, turn on custom SMTP:
   - Host `smtp.resend.com`, port `465`, username `resend`, password = the API key
   - Sender email e.g. `login@yourdomain.com`, sender name `Growth, Income & Goals`
4. Optional: in **Authentication → Emails → Templates**, edit the "Magic Link" email text.

## Making Pro codes

Run these in the Supabase SQL Editor:

```sql
-- One winner (single use, never expires)
select public.create_pro_code(1, null, 'Dec giveaway, YouTube comments');

-- 50 uses, expires in 30 days
select public.create_pro_code(50, now() + interval '30 days', 'Video shout-out');

-- Who used which code
select c.code, c.note, r.email, r.redeemed_at
from code_redemptions r join promo_codes c on c.id = r.code_id
order by r.redeemed_at desc;
```

## Rules the database enforces

- Each user can read and change only their own rows.
- Only the server can turn on Pro (a payment or a valid code). The browser can't.
- Free plan: 1 platform, 1 revenue stream, 1 open goal without a picture. Bought goals don't count toward the limit.
- Pro codes: 5 wrong tries per hour per account. Codes avoid look-alike characters (no 0/O, 1/I/L).
- Deleting an account removes all of its data. The record of which email redeemed a code is kept.
- Showing only the last 3 months on Free is done in the app; older months stay stored.

## Not built yet

- Adding opted-in users to a Resend marketing audience (needs a small server function)
- Goal pictures (Pro)
- The $49 / $39 payment (Pro can be unlocked with a code for now)

## Payments (Stripe Managed Payments)

1. Stripe: a $49 and a $39 one-time Pro price, each with a Payment Link with Managed Payments on,
   and after payment redirect to `https://track.tommyspijkers.com/#/settings?paid=1`.
2. Put the $49 Payment Link in `docs/config.js` as `proPaymentLink`, and the $39 one
   (for accounts that signed up through an affiliate link) as `proPaymentLinkReferred`.
3. Stripe webhook to `https://azsxzywoejzeltujmray.supabase.co/functions/v1/stripe-webhook`
   with events `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   and `charge.refunded`.
4. Supabase: deploy `stripe-webhook` with Verify JWT off, and set the secret
   `STRIPE_WEBHOOK_SECRET` to the webhook's signing secret.

## Sign-in page screenshots

The carousel on the sign-in page shows `docs/demo/*.webp`: screenshots of the
test copy with a made-up creator (`tests/ui/index.html?demo`, after
`sh tests/ui/build.sh`). Retake them when the app's look changes.
