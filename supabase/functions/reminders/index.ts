// Supabase Edge Function "reminders": on the 1st of each month, emails
// everyone who hasn't logged last month yet, through Resend.
//
// Turn OFF "Verify JWT" for this function: it checks CRON_SECRET itself, and
// mail apps call it without a login for one-click unsubscribe.
//
// Secrets (Edge Functions > Secrets):
//   RESEND_API_KEY  already set for the feedback function
//   CRON_SECRET     a long random password; the monthly schedule sends it
//
// Calls:
//   POST, header x-cron-secret               send this month's reminders
//   POST, same header, body {"test_to": "…"}  send one sample email, nothing saved
//   POST ?unsub=<token>                      one-click unsubscribe from a mail app
const SITE = 'https://track.tommyspijkers.com';
const FROM = 'CreatorTrack <track@mail.tommyspijkers.com>';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function serviceKey() {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (k) return k;
  try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0] as string; } catch { return ''; }
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const key = serviceKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function same(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// The month to remind about: last month (UTC), as 'YYYY-MM'.
function lastMonth() {
  const d = new Date();
  const p = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  return `${p.getUTCFullYear()}-${String(p.getUTCMonth() + 1).padStart(2, '0')}`;
}

function email(to: string, token: string, key: string) {
  const name = MONTHS[Number(key.slice(5, 7)) - 1];
  const logUrl = `${SITE}/#/log?m=${key}`;
  const offUrl = `${SITE}/?unsubscribe=${token}`;
  const oneClick = `${Deno.env.get('SUPABASE_URL')}/functions/v1/reminders?unsub=${token}`;
  const font = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>Time to log ${name}</title></head>
<body style="margin:0;padding:0;background:#f6f7f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Takes about a minute. Your dashboard and goal update right away.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7f9;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e3e6eb;border-radius:16px;">
      <tr><td style="padding:32px 32px 8px 32px;font-family:${font};">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="width:30px;height:30px;background:#2f6fde;border-radius:9px;text-align:center;vertical-align:middle;color:#ffffff;font-size:16px;font-weight:700;line-height:30px;">&#8599;</td>
          <td style="padding-left:10px;font-size:15px;font-weight:700;color:#14171f;">CreatorTrack</td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:20px 32px 0 32px;font-family:${font};">
        <h1 style="margin:0 0 10px 0;font-size:22px;line-height:1.3;color:#14171f;">Time to log ${name}</h1>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#5d6472;">${name} is over. Add your followers, views, posts and income so your dashboard and goal stay up to date. It takes about a minute.</p>
      </td></tr>
      <tr><td style="padding:24px 32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#2f6fde;border-radius:10px;">
          <a href="${logUrl}" style="display:block;padding:14px 20px;font-family:${font};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">Log ${name}</a>
        </td></tr></table>
      </td></tr>
      <tr><td style="padding:0 32px 28px 32px;font-family:${font};">
        <p style="margin:0;font-size:13px;line-height:1.6;color:#5d6472;">Good month? Use <strong>Share my progress</strong> on your dashboard to make a picture of it for your socials.</p>
      </td></tr>
    </table>
    <p style="margin:16px 0 0 0;max-width:480px;font-family:${font};font-size:12px;line-height:1.6;color:#8a909c;">You get this on the 1st of each month because monthly reminders are on. <a href="${offUrl}" style="color:#8a909c;">Turn off reminders</a><br>CreatorTrack &middot; <a href="${SITE}" style="color:#8a909c;">track.tommyspijkers.com</a></p>
  </td></tr>
</table>
</body></html>`;
  const text = `Time to log ${name}\n\n${name} is over. Add your followers, views, posts and income so your dashboard and goal stay up to date. It takes about a minute.\n\nLog ${name}: ${logUrl}\n\nGood month? Use "Share my progress" on your dashboard to make a picture of it.\n\nTurn off monthly reminders: ${offUrl}`;
  return {
    from: Deno.env.get('REMINDER_FROM') || FROM,
    to: [to],
    reply_to: 'track@tommyspijkers.com',
    subject: `Time to log your ${name} numbers`,
    html,
    text,
    headers: { 'List-Unsubscribe': `<${oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}

async function sendBatch(emails: unknown[]) {
  const r = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(emails),
  });
  if (!r.ok) throw new Error(`Resend ${r.status} ${await r.text()}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const url = new URL(req.url);

  // One-click unsubscribe (mail apps POST here, without a login).
  const unsub = url.searchParams.get('unsub');
  if (unsub) {
    await rpc('unsubscribe_reminders', { p_token: unsub });
    return reply(200, { ok: true });
  }

  if (!same(req.headers.get('x-cron-secret') || '', Deno.env.get('CRON_SECRET') || '')) return reply(401, { error: 'unauthorized' });
  if (!Deno.env.get('RESEND_API_KEY')) return reply(500, { error: 'not_configured' });

  let input: { test_to?: string; month?: string } = {};
  try { input = await req.json(); } catch { /* no body */ }
  const key = /^\d{4}-\d{2}$/.test(input.month || '') ? input.month! : lastMonth();

  if (input.test_to) {
    await sendBatch([email(input.test_to, 'sample', key)]);
    return reply(200, { ok: true, test: true, month: key });
  }

  // Resend takes up to 100 emails per call, about 2 calls a second.
  const people: { id: string; email: string; token: string }[] = await rpc('reminder_recipients', { p_month: `${key}-01` });
  let sent = 0;
  for (let i = 0; i < people.length; i += 100) {
    const group = people.slice(i, i + 100);
    try {
      await sendBatch(group.map((p) => email(p.email, p.token, key)));
    } catch (e) {
      console.error(e);
      return reply(502, { error: 'send_failed', month: key, sent, waiting: people.length - sent });
    }
    await rpc('mark_reminded', { p_ids: group.map((p) => p.id), p_month: `${key}-01` });
    sent += group.length;
    await sleep(600);
  }
  return reply(200, { ok: true, month: key, sent });
});
