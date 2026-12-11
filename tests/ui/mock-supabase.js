// A tiny in-browser stand-in for supabase-js, for clicking through the UI
// without a real database. Not used by the live site.
const uid = 'u1';
const db = {
  profiles: [{ id: uid, email: 'you@example.com', currency: 'USD', tax_rate: 30, is_pro: false, marketing_opt_in: false, goal_mode: 'items', yearly_target: null, created_at: '2026-01-01' }],
  platforms: [], streams: [], goals: [], months: [], platform_stats: [], stream_income: [], deals: [],
};
window.__db = db;
let n = 0;
const id = () => `id${++n}`;
const now = () => new Date(Date.now() + n).toISOString();

class Q {
  constructor(t) { this.t = t; this.f = []; this.op = 'select'; this.ord = []; this.one = false; this.ret = false; }
  select() { if (this.op !== 'select') this.ret = true; return this; }
  order(c, o = {}) { this.ord.push([c, o.ascending !== false]); return this; }
  eq(c, v) { this.f.push([c, v]); return this; }
  in(c, vs) { this.fin = [c, vs]; return this; }
  single() { this.one = true; return this; }
  insert(rows) { this.op = 'insert'; this.rows = [].concat(rows); return this; }
  update(p) { this.op = 'update'; this.patch = p; return this; }
  upsert(rows, o) { this.op = 'upsert'; this.rows = [].concat(rows); this.conf = o.onConflict.split(','); return this; }
  delete() { this.op = 'delete'; return this; }
  match(r) { return this.f.every(([c, v]) => r[c] === v) && (!this.fin || this.fin[1].includes(r[this.fin[0]])); }
  run() {
    const T = db[this.t];
    let out = [];
    if (this.op === 'insert') {
      out = this.rows.map((r) => ({ id: id(), user_id: uid, created_at: now(), sort_order: 0, ...r }));
      T.push(...out);
    } else if (this.op === 'upsert') {
      for (const r of this.rows) {
        const hit = T.find((x) => this.conf.every((c) => x[c] === r[c]));
        if (hit) { Object.assign(hit, r); out.push(hit); } else { const x = { id: id(), created_at: now(), ...r }; T.push(x); out.push(x); }
      }
    } else if (this.op === 'update') {
      out = T.filter((r) => this.match(r)); out.forEach((r) => Object.assign(r, this.patch));
    } else if (this.op === 'delete') {
      const gone = T.filter((r) => this.match(r));
      db[this.t] = T.filter((r) => !this.match(r));
      // cascades
      for (const g of gone) {
        if (this.t === 'months') { db.platform_stats = db.platform_stats.filter((s) => s.month_id !== g.id); db.stream_income = db.stream_income.filter((s) => s.month_id !== g.id); }
        if (this.t === 'platforms') db.platform_stats = db.platform_stats.filter((s) => s.platform_id !== g.id);
        if (this.t === 'streams') db.stream_income = db.stream_income.filter((s) => s.stream_id !== g.id);
      }
    } else {
      out = T.filter((r) => this.match(r)).map((r) => ({ ...r }));
      for (const [c, asc] of [...this.ord].reverse()) out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
    }
    const data = this.one ? out[0] ?? null : (this.op === 'select' || this.ret ? out.map((r) => ({ ...r })) : null);
    return { data, error: null };
  }
  then(res, rej) { try { res(this.run()); } catch (e) { rej(e); } }
}

let listener;
const session = { user: { id: uid, email: 'you@example.com' } };
export function createClient() {
  return {
    from: (t) => new Q(t),
    storage: {
      from: () => ({
        upload: async (path, blob) => { (window.__files ||= {})[path] = URL.createObjectURL(blob); (window.__blobs ||= {})[path] = blob; return { data: { path }, error: null }; },
        download: async (path) => (window.__blobs?.[path] ? { data: window.__blobs[path], error: null } : { data: null, error: { message: 'not found' } }),
        createSignedUrls: async (paths) => ({ data: paths.map((p) => ({ path: p, signedUrl: window.__files?.[p] || null })), error: null }),
        remove: async (paths) => { for (const p of paths) delete window.__files?.[p]; (window.__removed ||= []).push(...paths); return { data: null, error: null }; },
        list: async () => ({ data: Object.keys(window.__files || {}).map((p) => ({ name: p.split('/').pop() })), error: null }),
      }),
    },
    functions: { invoke: async (name, { body }) => { (window.__sent ||= []).push({ name, body }); return { data: { ok: true }, error: null }; } },
    rpc: async (name, args = {}) => {
      if (name === 'redeem_pro_code') { db.profiles[0].is_pro = true; return { data: 'ok', error: null }; }
      if (name === 'join_affiliates') {
        db.affiliate = { ...(db.affiliate || { code: 'abc12345', signups: 3, sales: 2, waiting: 10, ready: 10, paid: 0 }), payout_name: args.p_name, payout_email: args.p_email.toLowerCase(), country: args.p_country };
        return { data: db.affiliate.code, error: null };
      }
      if (name === 'my_affiliate') return { data: db.affiliate || null, error: null };
      if (name === 'claim_referral') { (window.__claims ||= []).push(args.p_code); return { data: 'ok', error: null }; }
      if (name === 'admin_affiliates') return { data: db.adminRows || [], error: null };
      if (name === 'admin_mark_paid') { const r = db.adminRows.find((x) => x.user_id === args.p_affiliate); const v = r.ready; r.paid_this_year += v; r.ready = 0; return { data: v, error: null }; }
      if (name === 'admin_set_tax_form') { db.adminRows.find((x) => x.user_id === args.p_affiliate).tax_form_at = args.p_on_file ? '2026-12-11' : null; return { data: null, error: null }; }
      return { data: null, error: null };
    },
    auth: {
      onAuthStateChange(cb) { listener = cb; setTimeout(() => cb('SIGNED_IN', session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithOtp: async () => ({ error: null }),
      verifyOtp: async ({ token }) => { if (token !== '123456') return { error: { status: 403 } }; setTimeout(() => listener('SIGNED_IN', session), 0); return { error: null }; },
      getUser: async () => ({ data: { user: session.user }, error: null }),
      signOut: async () => { listener('SIGNED_OUT', null); return { error: null }; },
    },
  };
}
