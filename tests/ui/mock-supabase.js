// A tiny in-browser stand-in for supabase-js, for clicking through the UI
// without a real database. Not used by the live site.
const uid = 'u1';
const db = {
  profiles: [{ id: uid, email: 'you@example.com', currency: 'USD', tax_rate: 30, is_pro: false, marketing_opt_in: false, goal_mode: 'items', yearly_target: null, created_at: '2026-01-01' }],
  platforms: [], streams: [], goals: [], months: [], platform_stats: [], stream_income: [], deals: [],
};
window.__db = db;
let n = 0;

// ?demo: a made-up creator with a year of data, for the sign-in page screenshots.
if (new URLSearchParams(location.search).has('demo')) {
  Object.assign(db.profiles[0], { is_pro: true, tax_rate: 30 });
  const plats = [['YouTube', '@mayamakes', 18400, 2.1, 210000, 0.09, 6], ['TikTok', '@maya.makes', 31000, 1.9, 880000, 0.11, 22], ['Instagram', '@maya.makes', 12600, 1.7, 160000, 0.07, 18]];
  db.platforms = plats.map(([platform, account_name], i) => ({ id: `p${i}`, user_id: uid, platform, account_name, sort_order: i, created_at: `2025-01-0${i + 1}` }));
  const streams = [['Brand deals', [2400, 1800, 3200, 2900, 4100, 3600, 5200, 4400, 6100, 5300, 7200, 8400]], ['Ad revenue', [620, 650, 700, 760, 810, 900, 980, 1050, 1120, 1240, 1380, 1520]], ['Affiliate', [310, 280, 360, 420, 390, 470, 520, 610, 580, 690, 760, 940]]];
  db.streams = streams.map(([name], i) => ({ id: `s${i}`, user_id: uid, name, sort_order: i, created_at: `2025-01-0${i + 1}` }));
  for (let k = 0; k < 12; k++) {
    const d = new Date(2025, 11 + k, 1); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const m = { id: `m${k}`, user_id: uid, month: `${key}-01`, created_at: `${key}-28` };
    db.months.push(m);
    plats.forEach(([, , f0, fg, v0, vg, posts], i) => db.platform_stats.push({ month_id: m.id, platform_id: `p${i}`, user_id: uid, followers: Math.round(f0 * Math.pow(fg, k / 11) / 10) * 10, views: Math.round(v0 * (1 + vg * k) * (1 + 0.08 * Math.sin(k * 1.7)) / 100) * 100, posts: posts + (k % 3) }));
    streams.forEach(([, amounts], i) => db.stream_income.push({ month_id: m.id, stream_id: `s${i}`, user_id: uid, amount: amounts[k] }));
  }
  db.goals = [
    { id: 'g0', user_id: uid, name: 'New camera setup', price: 3500, sort_order: 0, bought_on: '2026-03-14', bought_price: 3380, created_at: '2025-12-01' },
    { id: 'g1', user_id: uid, name: 'Trip to Japan', price: 8000, sort_order: 1, created_at: '2025-12-02' },
    { id: 'g2', user_id: uid, name: 'House down payment', price: 60000, sort_order: 2, created_at: '2025-12-03' },
  ];
  db.deals = [
    { id: 'd0', user_id: uid, brand: 'Lumen Skincare', amount: 3200, agreed_on: '2026-11-02', due_on: '2026-12-20', paid_on: null, note: '1 video + 3 stories', stream_id: null, in_income: false, created_at: '2026-11-02' },
    { id: 'd1', user_id: uid, brand: 'Northpeak Outdoors', amount: 2500, agreed_on: '2026-10-10', due_on: '2026-12-01', paid_on: null, note: 'UGC: 4 clips', stream_id: null, in_income: false, created_at: '2026-10-10' },
    { id: 'd2', user_id: uid, brand: 'Brewly Coffee', amount: 1800, agreed_on: '2026-11-18', due_on: '2027-01-15', paid_on: null, note: 'TikTok series', stream_id: null, in_income: false, created_at: '2026-11-18' },
    { id: 'd3', user_id: uid, brand: 'Kitecam', amount: 4100, agreed_on: '2026-10-01', due_on: '2026-11-15', paid_on: '2026-11-12', note: 'YouTube integration', stream_id: 's0', in_income: true, created_at: '2026-10-01' },
    { id: 'd4', user_id: uid, brand: 'Fernway Travel', amount: 2900, agreed_on: '2026-09-12', due_on: '2026-10-30', paid_on: '2026-10-28', note: '', stream_id: 's0', in_income: true, created_at: '2026-09-12' },
  ];
  // Simple flat illustrations as goal pictures.
  const art = {
    camera(c, w, h) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffe7d1'); g.addColorStop(1, '#ffc9a3'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2b2f3a'; c.beginPath(); c.roundRect(w * .2, h * .34, w * .6, h * .4, 28); c.fill();
      c.beginPath(); c.roundRect(w * .3, h * .26, w * .16, h * .1, 10); c.fill();
      c.fillStyle = '#596173'; c.beginPath(); c.arc(w * .5, h * .54, h * .15, 0, 7); c.fill();
      c.fillStyle = '#9fb3d9'; c.beginPath(); c.arc(w * .5, h * .54, h * .09, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.globalAlpha = .7; c.beginPath(); c.arc(w * .47, h * .51, h * .025, 0, 7); c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#ff7a59'; c.beginPath(); c.arc(w * .72, h * .41, h * .025, 0, 7); c.fill();
    },
    japan(c, w, h) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffb199'); g.addColorStop(.6, '#ffd9b8'); g.addColorStop(1, '#ffe9d6'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ff5f57'; c.beginPath(); c.arc(w * .72, h * .3, h * .13, 0, 7); c.fill();
      c.fillStyle = '#6b7fb3'; c.beginPath(); c.moveTo(w * .08, h * .82); c.lineTo(w * .42, h * .34); c.lineTo(w * .52, h * .34); c.lineTo(w * .92, h * .82); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * .35, h * .44); c.lineTo(w * .42, h * .34); c.lineTo(w * .52, h * .34); c.lineTo(w * .6, h * .44); c.lineTo(w * .54, h * .41); c.lineTo(w * .49, h * .46); c.lineTo(w * .44, h * .41); c.fill();
      c.fillStyle = '#3d4f82'; c.fillRect(0, h * .8, w, h * .2);
      c.fillStyle = '#d64545'; c.fillRect(w * .14, h * .56, w * .03, h * .26); c.fillRect(w * .27, h * .56, w * .03, h * .26); c.fillRect(w * .1, h * .55, w * .24, h * .035); c.fillRect(w * .12, h * .62, w * .2, h * .025);
    },
    house(c, w, h) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#cfe6ff'); g.addColorStop(1, '#eaf4ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#9bd18b'; c.beginPath(); c.ellipse(w * .25, h * .95, w * .5, h * .25, 0, 0, 7); c.fill(); c.fillStyle = '#7cc26d'; c.beginPath(); c.ellipse(w * .85, h * .98, w * .5, h * .26, 0, 0, 7); c.fill();
      c.fillStyle = '#fff7ec'; c.fillRect(w * .3, h * .45, w * .4, h * .33);
      c.fillStyle = '#e0674f'; c.beginPath(); c.moveTo(w * .25, h * .47); c.lineTo(w * .5, h * .24); c.lineTo(w * .75, h * .47); c.fill();
      c.fillStyle = '#4a6fa5'; c.fillRect(w * .46, h * .6, w * .08, h * .18);
      c.fillStyle = '#9cc7f0'; c.fillRect(w * .34, h * .53, w * .08, h * .08); c.fillRect(w * .58, h * .53, w * .08, h * .08);
      c.fillStyle = '#fff'; c.globalAlpha = .9; c.beginPath(); c.ellipse(w * .2, h * .2, w * .09, h * .05, 0, 0, 7); c.ellipse(w * .27, h * .18, w * .07, h * .05, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    },
  };
  for (const [i, name] of [[0, 'camera'], [1, 'japan'], [2, 'house']]) {
    const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600;
    art[name](cv.getContext('2d'), 800, 600);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9));
    const path = `${uid}/g${i}.jpg`;
    (window.__blobs ||= {})[path] = blob; (window.__files ||= {})[path] = URL.createObjectURL(blob);
    db.goals[i].image_path = path;
  }
  localStorage.setItem('gig-getapp-hide', '1'); localStorage.setItem('gig-install-hide', '1');
  document.documentElement.classList.add('demo');
  const st = document.createElement('style');
  st.textContent = '.demo .year-card, .demo #toast, .demo .foot { display: none !important; }';
  document.head.appendChild(st);
  // &at=Heading: scroll so that heading sits at the top (for screenshots).
  const at = new URLSearchParams(location.search).get('at');
  if (at) setTimeout(() => {
    const h = [...document.querySelectorAll('main h1, main h2')].find((x) => x.textContent.trim() === at);
    if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 24);
  }, 1500);
}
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
