// Supabase Edge Function "feedback": emails a signed-in user's idea to you via Resend.
//
// Secrets to set in Supabase (Edge Functions > Secrets):
//   RESEND_API_KEY  your Resend API key
//   FEEDBACK_TO     the address that should receive the messages
//   FEEDBACK_FROM   optional; defaults to track@mail.tommyspijkers.com
//                   (mail.tommyspijkers.com is the domain verified in Resend)
const ALLOWED = ['https://track.tommyspijkers.com', 'http://localhost:8765'];
const KINDS: Record<string, string> = { idea: 'Feature request', problem: 'Something isn\'t working', question: 'Question' };

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get('origin')), 'Content-Type': 'application/json' };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  // Only signed-in users: ask Supabase who the login token belongs to.
  const auth = req.headers.get('authorization') || '';
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const who = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: auth, apikey } });
  if (!who.ok) return reply(401, { error: 'not_signed_in' });
  const user = await who.json();

  let input: { kind?: string; message?: string };
  try { input = await req.json(); } catch { return reply(400, { error: 'bad_request' }); }
  const message = String(input.message || '').trim();
  if (!message || message.length > 2000) return reply(400, { error: 'bad_message' });
  const label = KINDS[input.kind || ''] || KINDS.idea;

  const to = Deno.env.get('FEEDBACK_TO');
  const key = Deno.env.get('RESEND_API_KEY');
  if (!to || !key) return reply(500, { error: 'not_configured' });

  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('FEEDBACK_FROM') || 'Growth, Income & Goals <track@mail.tommyspijkers.com>',
      to: [to],
      reply_to: user.email,
      subject: `${label} from ${user.email}`,
      text: `${label}\nFrom: ${user.email}\n\n${message}\n\n(Reply to this email to answer them.)`,
    }),
  });
  if (!sent.ok) {
    console.error('Resend error', sent.status, await sent.text());
    return reply(502, { error: 'send_failed' });
  }
  return reply(200, { ok: true });
});
