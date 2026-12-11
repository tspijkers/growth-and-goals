// Supabase Edge Function "stripe-webhook": turns on Pro after a paid Stripe
// checkout, and turns it off again after a full refund.
//
// Stripe setup: a Payment Link (Managed Payments on) for Pro. The app opens it
// with ?client_reference_id=<user id>, and Stripe sends that id back here.
//
// Secrets to set in Supabase (Edge Functions > Secrets):
//   STRIPE_WEBHOOK_SECRET  the "Signing secret" of the Stripe webhook (whsec_...)
//   STRIPE_ALLOW_TEST      set to "yes" only while testing with the sandbox; remove at launch
// Uses the project's built-in service key to call record_payment/refund_payment.
// In the function's settings, turn OFF "Verify JWT": Stripe signs its own requests.

const enc = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Stripe-Signature: t=<time>,v1=<hmac>[,v1=...]. HMAC-SHA256 of "<t>.<body>".
async function verified(body: string, header: string, secret: string) {
  const parts = header.split(',').map((p) => p.split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // 5 minutes
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${body}`)));
  return sigs.some((s) => same(s, want));
}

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
  return r.json();
}

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const body = await req.text();
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') || '';
  if (!secret || !(await verified(body, req.headers.get('stripe-signature') || '', secret))) {
    return reply(400, { error: 'bad_signature' });
  }

  const event = JSON.parse(body);
  if (!event.livemode && Deno.env.get('STRIPE_ALLOW_TEST') !== 'yes') return reply(200, { skipped: 'test_mode' });
  const o = event.data?.object || {};
  try {
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      if (o.mode !== 'payment' || o.payment_status !== 'paid') return reply(200, { skipped: 'not_paid' });
      if (!UUID.test(o.client_reference_id || '')) return reply(200, { skipped: 'no_user' });
      const result = await rpc('record_payment', {
        p_user: o.client_reference_id,
        p_order: o.payment_intent || o.id,
        p_amount: (o.amount_total || 0) / 100,
        p_currency: o.currency || 'usd',
      });
      return reply(200, { result });
    }
    if (event.type === 'charge.refunded') {
      if (!o.refunded || !o.payment_intent) return reply(200, { skipped: 'partial_refund' });
      const result = await rpc('refund_payment', { p_order: o.payment_intent });
      return reply(200, { result });
    }
    return reply(200, { skipped: event.type });
  } catch (e) {
    console.error(e);
    return reply(500, { error: 'failed' }); // Stripe retries later
  }
});
