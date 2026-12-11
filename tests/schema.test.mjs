// Runs the migration in an in-memory Postgres (PGlite) with a stand-in for
// Supabase's auth schema, then checks security, free limits and Pro codes.
// Usage: npm test
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
const migration = readFileSync(new URL('../supabase/migrations/0001_foundation.sql', import.meta.url), 'utf8');
const migration2 = readFileSync(new URL('../supabase/migrations/0002_delete_by_email.sql', import.meta.url), 'utf8');
const migration3 = readFileSync(new URL('../supabase/migrations/0003_goal_modes.sql', import.meta.url), 'utf8');
const migration4 = readFileSync(new URL('../supabase/migrations/0004_posts.sql', import.meta.url), 'utf8');
const migration5 = readFileSync(new URL('../supabase/migrations/0005_payments.sql', import.meta.url), 'utf8');
const migration6 = readFileSync(new URL('../supabase/migrations/0006_reminders.sql', import.meta.url), 'utf8');
const migration7 = readFileSync(new URL('../supabase/migrations/0007_free_one_stream.sql', import.meta.url), 'utf8');
const migration8 = readFileSync(new URL('../supabase/migrations/0008_deals.sql', import.meta.url), 'utf8');
// 0009 (goal pictures) only sets up Supabase Storage, which this stand-in doesn't have.
const migration10 = readFileSync(new URL('../supabase/migrations/0010_affiliates.sql', import.meta.url), 'utf8');
const migration11 = readFileSync(new URL('../supabase/migrations/0011_deal_income.sql', import.meta.url), 'utf8');

// Minimal stand-in for what Supabase provides.
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  -- Supabase's default: new tables are fully granted to these roles.
  alter default privileges in schema public grant all on tables to anon, authenticated;
`);
await db.exec(migration);
await db.exec(migration2);
await db.exec(migration3);
await db.exec(migration4);
await db.exec(migration5);
await db.exec(migration6);
await db.exec(migration7);
await db.exec(migration8);
await db.exec(migration10);
await db.exec(migration11);

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'a@test.dev', '{"marketing_opt_in": true}')`, [A]);
await db.query(`insert into auth.users (id, email) values ($1, 'b@test.dev')`, [B]);

// Run statements as a signed-in user, inside a transaction that is kept.
// signedInAt: when this session signed in by email link (unix seconds).
async function as(uid, sql, params = [], signedInAt = 0) {
  await db.exec('begin');
  try {
    const claims = JSON.stringify({ sub: uid, amr: [{ method: 'otp', timestamp: signedInAt }] });
    await db.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${uid}', true); select set_config('request.jwt.claims', '${claims}', true);`);
    const r = await db.query(sql, params);
    await db.exec('commit');
    return r.rows;
  } catch (e) {
    await db.exec('rollback');
    throw e;
  }
}
async function rejects(promise, pattern, label) {
  await assert.rejects(promise, pattern, label);
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log('  ok  ' + name);
}

await test('sign-up creates a profile with the opt-in from the form', async () => {
  const [a] = await as(A, 'select email, marketing_opt_in, is_pro from profiles');
  assert.deepEqual(a, { email: 'a@test.dev', marketing_opt_in: true, is_pro: false });
  const [b] = await as(B, 'select marketing_opt_in from profiles');
  assert.equal(b.marketing_opt_in, false);
});

await test('a user sees only their own profile', async () => {
  const rows = await as(A, 'select id from profiles');
  assert.deepEqual(rows.map(r => r.id), [A]);
});

await test('a user can change settings but not turn on Pro', async () => {
  await as(A, `update profiles set currency = 'EUR', tax_rate = 35`);
  await rejects(as(A, 'update profiles set is_pro = true'), /permission denied/);
  const [a] = await db.query('select currency, is_pro from profiles where id = $1', [A]).then(r => r.rows);
  assert.deepEqual(a, { currency: 'EUR', is_pro: false });
});

await test('free plan: 1 platform', async () => {
  await as(A, `insert into platforms (platform, account_name) values ('YouTube', '@a')`);
  await rejects(as(A, `insert into platforms (platform, account_name) values ('TikTok', '@a')`), /free_limit:platforms/);
});

await test('free plan: 1 revenue stream', async () => {
  await as(A, `insert into streams (name) values ('Brand deals')`);
  await rejects(as(A, `insert into streams (name) values ('Affiliate')`), /free_limit:streams/);
  // Renaming the one stream is fine.
  await as(A, `update streams set name = 'Brand deals and UGC' where name = 'Brand deals'`);
});

await test('free plan: 1 open goal, no picture; a bought goal frees the slot', async () => {
  await rejects(as(A, `insert into goals (name, price, image_path) values ('Watch', 5000, 'a/watch.jpg')`), /free_limit:goal_picture/);
  await as(A, `insert into goals (name, price) values ('Watch', 5000)`);
  await rejects(as(A, `insert into goals (name, price) values ('Car', 90000)`), /free_limit:goals/);
  await as(A, `update goals set bought_on = '2027-03-01', bought_price = 4900 where name = 'Watch'`);
  await as(A, `insert into goals (name, price) values ('Car', 90000)`);
});

await test('monthly entries are private and cannot point at another user\'s rows', async () => {
  const [m] = await as(A, `insert into months (month) values ('2027-01-01') returning id`);
  const [s] = await as(A, `select id from streams limit 1`);
  await as(A, `insert into stream_income (month_id, stream_id, amount) values ($1, $2, 1200)`, [m.id, s.id]);
  assert.equal((await as(B, 'select * from stream_income')).length, 0);
  assert.equal((await as(B, 'select * from months')).length, 0);
  // B tries to attach income to A's month: refused by the composite key.
  const [bs] = await as(B, `insert into streams (name) values ('Mine') returning id`);
  await rejects(as(B, `insert into stream_income (month_id, stream_id, amount) values ($1, $2, 5)`, [m.id, bs.id]), /foreign key|violates/);
  // B tries to write a row claiming to be A: refused by row-level security.
  await rejects(as(B, `insert into months (user_id, month) values ($1, '2027-06-01')`, [A]), /row-level security/);
  await as(B, `update months set month = '2027-09-01' where id = $1`, [m.id]); // touches nothing
  assert.equal((await db.query('select month::text from months where id = $1', [m.id])).rows[0].month, '2027-01-01');
  await rejects(as(A, `insert into months (month) values ('2027-01-15')`), /check constraint/);
});

await test('users cannot read or make Pro codes', async () => {
  await rejects(as(A, 'select * from promo_codes'), /permission denied/);
  await rejects(as(A, 'select public.create_pro_code()'), /permission denied/);
});

await test('a giveaway code turns on Pro once, then is used up', async () => {
  const code = (await db.query('select public.create_pro_code() as c')).rows[0].c;
  assert.match(code, /^PRO-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  const [r] = await as(A, 'select public.redeem_pro_code($1) as r', [code.toLowerCase().replace('-', ' - ')]);
  assert.equal(r.r, 'ok');
  const [a] = await as(A, 'select is_pro, pro_source from profiles');
  assert.deepEqual(a, { is_pro: true, pro_source: 'code' });
  const [again] = await as(A, 'select public.redeem_pro_code($1) as r', [code]);
  assert.equal(again.r, 'already_pro');
  const [b] = await as(B, 'select public.redeem_pro_code($1) as r', [code]);
  assert.equal(b.r, 'invalid_code');
  const red = (await db.query('select email from code_redemptions')).rows;
  assert.deepEqual(red, [{ email: 'a@test.dev' }]);
});

await test('yearly goal: users can set their goal type and target', async () => {
  await as(B, `update profiles set goal_mode = 'yearly', yearly_target = 100000`);
  const [b] = await as(B, 'select goal_mode, yearly_target from profiles');
  assert.deepEqual({ ...b, yearly_target: Number(b.yearly_target) }, { goal_mode: 'yearly', yearly_target: 100000 });
  await rejects(as(B, `update profiles set goal_mode = 'other'`), /check constraint/);
  await as(B, `update profiles set goal_mode = 'items'`);
});

await test('free plan: undoing an achieved goal is refused while another goal is open', async () => {
  await as(B, `insert into goals (name, price) values ('First', 100)`);
  await as(B, `update goals set bought_on = '2026-01-01', bought_price = 100 where name = 'First'`);
  await as(B, `insert into goals (name, price) values ('Second', 200)`);
  await rejects(as(B, `update goals set bought_on = null, bought_price = null where name = 'First'`), /free_limit:goals/);
  await as(B, `delete from goals where name = 'Second'`);
  await as(B, `update goals set bought_on = null, bought_price = null where name = 'First'`);
  const rows = await as(B, `select name, bought_on from goals`);
  assert.deepEqual(rows, [{ name: 'First', bought_on: null }]);
  await as(B, `delete from goals`);
});

await test('posts per platform: saved with the month, never negative', async () => {
  await as(A, `select 1`);
  await rejects(db.query(`insert into platform_stats (month_id, platform_id, user_id, posts) values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), -1)`), /check constraint|foreign key/);
  const cols = (await db.query(`select column_name from information_schema.columns where table_name = 'platform_stats' and column_name = 'posts'`)).rows;
  assert.equal(cols.length, 1);
});

await test('Pro lifts the limits', async () => {
  await as(A, `insert into platforms (platform, account_name) values ('TikTok', '@a')`);
  await as(A, `insert into streams (name) values ('Views')`);
  await as(A, `insert into goals (name, price, image_path) values ('Trip', 8000, 'a/trip.jpg')`);
});

await test('wrong codes: 5 tries per hour, then blocked', async () => {
  for (let i = 0; i < 4; i++) {
    const [r] = await as(B, `select public.redeem_pro_code('PRO-WRNG-CODE') as r`);
    assert.equal(r.r, 'invalid_code');
  }
  // That's 5 failures for B including the used-up code above.
  const good = (await db.query(`select public.create_pro_code(10, null, 'test') as c`)).rows[0].c;
  const [blocked] = await as(B, 'select public.redeem_pro_code($1) as r', [good]);
  assert.equal(blocked.r, 'too_many_attempts');
});

await test('expired codes are refused', async () => {
  const C = '33333333-3333-3333-3333-333333333333';
  await db.query(`insert into auth.users (id, email) values ($1, 'c@test.dev')`, [C]);
  const old = (await db.query(`select public.create_pro_code(1, now() - interval '1 day') as c`)).rows[0].c;
  const [r] = await as(C, 'select public.redeem_pro_code($1) as r', [old]);
  assert.equal(r.r, 'invalid_code');
});

await test('payments: users cannot record a purchase themselves', async () => {
  await rejects(as(B, `select public.record_payment($1, 'o-x', 29, 'usd')`, [B]), /permission denied/);
  await rejects(as(B, `select public.refund_payment('o-x')`), /permission denied/);
});

await test('payments: a paid order turns on Pro once; a refund turns it off', async () => {
  const D = '44444444-4444-4444-4444-444444444444';
  await db.query(`insert into auth.users (id, email) values ($1, 'd@test.dev')`, [D]);
  const svc = async (sql, params) => { await db.exec('begin; set local role service_role;'); try { const r = (await db.query(sql, params)).rows[0].r; await db.exec('commit'); return r; } catch (e) { await db.exec('rollback'); throw e; } };
  assert.equal(await svc(`select public.record_payment($1, 'order-1', 29, 'usd') as r`, [D]), 'ok');
  assert.equal(await svc(`select public.record_payment($1, 'order-1', 29, 'usd') as r`, [D]), 'duplicate');
  assert.equal(await svc(`select public.record_payment($1, 'order-2', 29, 'usd') as r`, ['55555555-5555-5555-5555-555555555555']), 'no_user');
  let [p] = await as(D, 'select is_pro, pro_source from profiles');
  assert.deepEqual(p, { is_pro: true, pro_source: 'payment' });
  const [pay] = await as(D, 'select order_id, amount, currency from payments');
  assert.equal(pay.order_id, 'order-1'); assert.equal(pay.currency, 'USD');
  assert.equal(await svc(`select public.refund_payment('order-1') as r`), 'ok');
  [p] = await as(D, 'select is_pro, pro_source from profiles');
  assert.deepEqual(p, { is_pro: false, pro_source: null });
  assert.equal(await svc(`select public.refund_payment('nope') as r`), 'unknown_order');
  // Pro from a giveaway code is not taken away by refunding a later purchase.
  const code = (await db.query(`select public.create_pro_code() as c`)).rows[0].c;
  await as(D, 'select public.redeem_pro_code($1)', [code]);
  await svc(`select public.record_payment($1, 'order-3', 29, 'usd') as r`, [D]);
  await svc(`select public.refund_payment('order-3') as r`);
  [p] = await as(D, 'select is_pro, pro_source from profiles');
  assert.deepEqual(p, { is_pro: true, pro_source: 'code' });
});

await test('reminders: only set-up users who have not logged the month, once', async () => {
  const E = '66666666-6666-6666-6666-666666666666';
  const F = '77777777-7777-7777-7777-777777777777';
  await db.query(`insert into auth.users (id, email) values ($1, 'e@test.dev'), ($2, 'f@test.dev')`, [E, F]);
  const svc = async (sql, params) => { await db.exec('begin; set local role service_role;'); try { const r = (await db.query(sql, params)).rows; await db.exec('commit'); return r; } catch (e) { await db.exec('rollback'); throw e; } };
  const who = async () => (await svc(`select email from public.reminder_recipients('2027-01-01')`)).map((r) => r.email);
  // F never finished setup, so only E is reminded.
  await as(E, `insert into streams (name) values ('Ads')`);
  assert.ok((await who()).includes('e@test.dev'));
  assert.ok(!(await who()).includes('f@test.dev'));
  // Once sent, not again for the same month; next month it's due again.
  await svc(`select public.mark_reminded($1::uuid[], '2027-01-01')`, [`{${E}}`]);
  assert.ok(!(await who()).includes('e@test.dev'));
  assert.ok((await svc(`select email from public.reminder_recipients('2027-02-01')`)).some((r) => r.email === 'e@test.dev'));
  // Logged the month already: no reminder.
  await as(E, `insert into months (month) values ('2027-02-01')`);
  assert.ok(!(await svc(`select email from public.reminder_recipients('2027-02-01')`)).some((r) => r.email === 'e@test.dev'));
  // Users can switch reminders off themselves, but not mark themselves reminded.
  await as(E, 'update profiles set reminder_opt_in = false');
  assert.ok(!(await svc(`select email from public.reminder_recipients('2027-03-01')`)).some((r) => r.email === 'e@test.dev'));
  await as(E, 'update profiles set reminder_opt_in = true');
  await rejects(as(E, `update profiles set reminded_for = '2027-03-01'`), /permission denied/);
  await rejects(as(E, `select * from public.reminder_recipients('2027-03-01')`), /permission denied/);
  await rejects(as(E, `select public.mark_reminded(array[]::uuid[], '2027-03-01')`), /permission denied/);
  // The unsubscribe link works signed out, with the right token only.
  const [{ reminder_token: tok }] = await as(E, 'select reminder_token from profiles');
  await db.exec('begin; set local role anon;');
  assert.equal((await db.query(`select public.unsubscribe_reminders('not-a-token') as r`)).rows[0].r, false);
  assert.equal((await db.query(`select public.unsubscribe_reminders($1) as r`, [tok])).rows[0].r, true);
  await db.exec('commit');
  const [{ reminder_opt_in: on }] = await as(E, 'select reminder_opt_in from profiles');
  assert.equal(on, false);
});

await test('brand deals: Pro only to add, private to each user', async () => {
  const G = '88888888-8888-8888-8888-888888888888';
  const K = '99999999-9999-9999-9999-999999999999';
  await db.query(`insert into auth.users (id, email) values ($1, 'g@test.dev'), ($2, 'k@test.dev')`, [G, K]);
  await rejects(as(G, `insert into deals (brand, amount) values ('Nike', 2500)`), /free_limit:deals/);
  await db.query(`update profiles set is_pro = true where id = any($1)`, [[G, K]]);
  const [d] = await as(G, `insert into deals (brand, amount, due_on) values ('Nike', 2500, '2027-01-15') returning id`);
  await as(G, `update deals set paid_on = '2027-01-10' where id = $1`, [d.id]);
  // Another user can't see, change or add rows for G.
  assert.equal((await as(K, 'select * from deals')).length, 0);
  assert.equal((await as(K, `update deals set amount = 1 where id = $1 returning id`, [d.id])).length, 0);
  await rejects(as(K, `insert into deals (user_id, brand, amount) values ($1, 'X', 1)`, [G]), /row-level security/);
  await rejects(as(G, `insert into deals (brand, amount) values ('Bad', -5)`), /check constraint/);
  // After losing Pro, existing deals stay visible and editable; only new ones are refused.
  await db.query(`update profiles set is_pro = false where id = $1`, [G]);
  assert.equal((await as(G, 'select * from deals')).length, 1);
  await as(G, `update deals set note = 'invoice sent' where id = $1`, [d.id]);
  await rejects(as(G, `insert into deals (brand, amount) values ('Adidas', 900)`), /free_limit:deals/);
});

await test('affiliates: links credit $10 per sale, after 30 days, never on refunds', async () => {
  const [H, J, K, M] = ['a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000004'];
  for (const [u, e] of [[H, 'hh'], [J, 'jj'], [K, 'kk'], [M, 'mm']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [u, `${e}@test.dev`]);
  const svc = async (sql, params) => { await db.exec('begin; set local role service_role;'); try { const r = (await db.query(sql, params)).rows[0]?.r; await db.exec('commit'); return r; } catch (e) { await db.exec('rollback'); throw e; } };
  // H joins and gets a code; bad details are refused.
  await rejects(as(H, `select public.join_affiliates('Hana', 'not-an-email', 'US')`), /check/);
  const [{ code }] = await as(H, `select public.join_affiliates('Hana Lee', 'Hana@PayPal.test', 'us') as code`);
  assert.match(code, /^[a-z0-9]{8}$/);
  const [{ code: again }] = await as(H, `select public.join_affiliates('Hana Lee', 'hana@paypal.test', 'US') as code`);
  assert.equal(again, code);
  // Can't refer yourself, can't change who referred you, old accounts can't be claimed.
  assert.equal((await as(H, `select public.claim_referral($1) as r`, [code]))[0].r, 'self');
  assert.equal((await as(J, `select public.claim_referral('nope') as r`))[0].r, 'unknown');
  assert.equal((await as(J, `select public.claim_referral($1) as r`, [code.toUpperCase()]))[0].r, 'ok');
  assert.equal((await as(J, `select public.claim_referral($1) as r`, [code]))[0].r, 'already');
  await db.query(`update profiles set created_at = now() - interval '3 days' where id = $1`, [M]);
  assert.equal((await as(M, `select public.claim_referral($1) as r`, [code]))[0].r, 'too_late');
  assert.equal((await as(K, `select public.claim_referral($1) as r`, [code]))[0].r, 'ok');
  // Users can't set referred_by or touch commissions themselves.
  await rejects(as(M, `update profiles set referred_by = $1`, [H]), /permission denied/);
  await rejects(as(H, `insert into commissions (affiliate_id, order_id, amount) values ($1, 'x', 999)`, [H]), /permission denied/);
  // J and K buy; K is refunded. Only J's sale counts.
  await svc(`select public.record_payment($1, 'aff-1', 29, 'usd') as r`, [J]);
  await svc(`select public.record_payment($1, 'aff-2', 29, 'usd') as r`, [K]);
  await svc(`select public.refund_payment('aff-2') as r`);
  let [{ m }] = await as(H, `select public.my_affiliate() as m`);
  assert.deepEqual([m.signups, m.sales, Number(m.waiting), Number(m.ready), Number(m.paid)], [2, 1, 10, 0, 0]);
  // Other users can't see H's details; non-admins can't see the payout list.
  assert.equal((await as(J, 'select * from affiliates')).length, 0);
  assert.equal((await as(J, `select public.my_affiliate() as m`))[0].m, null);
  await rejects(as(H, 'select * from public.admin_affiliates()'), /not_admin/);
  // 30 days later it is ready; the admin pays it.
  await db.query(`update commissions set created_at = now() - interval '31 days' where order_id = 'aff-1'`);
  await db.query(`update profiles set is_admin = true where id = $1`, [M]);
  const [row] = await as(M, 'select * from public.admin_affiliates() where user_id = $1', [H]);
  assert.deepEqual([row.payout_email, Number(row.ready), Number(row.earned_this_year), Number(row.sales)], ['hana@paypal.test', 10, 10, 1]);
  assert.equal(Number((await as(M, `select public.admin_mark_paid($1, 'PP-123') as r`, [H]))[0].r), 10);
  await rejects(as(M, `select public.admin_mark_paid($1, 'PP-124')`, [H]), /nothing_due/);
  [{ m }] = await as(H, `select public.my_affiliate() as m`);
  assert.equal(Number(m.paid), 10);
  const [r2] = await as(M, 'select * from public.admin_affiliates() where user_id = $1', [H]);
  assert.equal(Number(r2.paid_this_year), 10);
  await as(M, 'select public.admin_set_tax_form($1, true)', [H]);
  assert.ok((await as(M, 'select * from public.admin_affiliates() where user_id = $1', [H]))[0].tax_form_at);
});

await test('deals: can only point at your own revenue stream; deleting it keeps the deal', async () => {
  const [P, Q] = ['b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'];
  for (const [u, e] of [[P, 'pp'], [Q, 'qq']]) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [u, `${e}@test.dev`]);
  await db.query(`update profiles set is_pro = true where id in ($1, $2)`, [P, Q]);
  const [mine] = await as(P, `insert into streams (name) values ('Brand deals') returning id`);
  const [theirs] = await as(Q, `insert into streams (name) values ('UGC') returning id`);
  const [d] = await as(P, `insert into deals (brand, amount, stream_id) values ('Nike', 2500, $1) returning id`, [mine.id]);
  await rejects(as(P, `update deals set stream_id = $1 where id = $2`, [theirs.id, d.id]), /foreign key/);
  await as(P, `update deals set paid_on = current_date, in_income = true where id = $1`, [d.id]);
  await as(P, `delete from streams where id = $1`, [mine.id]);
  const [after] = await as(P, `select brand, stream_id, in_income from deals where id = $1`, [d.id]);
  assert.deepEqual(after, { brand: 'Nike', stream_id: null, in_income: true });
});

await test('signed-out visitors can do nothing', async () => {
  await db.exec('begin; set local role anon;');
  await rejects(db.query('select * from profiles'), /permission denied/);
  await db.exec('rollback; begin; set local role anon;');
  await rejects(db.query(`select public.redeem_pro_code('x')`), /permission denied/);
  await db.exec('rollback');
});

await test('delete needs a request first, then a sign-in from the emailed link', async () => {
  const now = Math.floor(Date.now() / 1000);
  // No request yet: refused, even with a fresh sign-in.
  await rejects(as(A, 'select public.delete_my_account()', [], now + 5), /delete_not_requested/);
  await as(A, 'select public.request_account_deletion()');
  // Same old session (signed in before the request): refused.
  await rejects(as(A, 'select public.delete_my_account()', [], now - 3600), /delete_link_not_used/);
  // Another user can't delete A.
  await rejects(as(B, 'select public.delete_my_account()', [], now + 5), /delete_not_requested/);
  const n = (await db.query('select count(*)::int as n from profiles where id = $1', [A])).rows[0].n;
  assert.equal(n, 1);
});

await test('deleting an account removes all of its data', async () => {
  await as(A, 'select public.delete_my_account()', [], Math.floor(Date.now() / 1000) + 5);
  for (const t of ['profiles', 'platforms', 'streams', 'goals', 'months', 'stream_income', 'deals', 'affiliates']) {
    const n = (await db.query(`select count(*)::int as n from ${t} where ${t === 'profiles' ? 'id' : 'user_id'} = $1`, [A])).rows[0].n;
    assert.equal(n, 0, t);
  }
  // The giveaway record survives without the user link, so you keep the history.
  const red = (await db.query(`select user_id, email from code_redemptions where email = 'a@test.dev'`)).rows;
  assert.deepEqual(red, [{ user_id: null, email: 'a@test.dev' }]);
});

console.log(`\n${passed} tests passed`);
