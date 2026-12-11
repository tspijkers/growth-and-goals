// Growth and Goals: the whole app in one file.
// Screens: setup, dashboard, log a month, goals, settings (hash routes).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.CT_CONFIG || {};
const $ = (id) => document.getElementById(id);
const VIEWS = ['v-setup', 'v-signin', 'v-sent', 'v-message', 'v-app'];
const show = (id) => VIEWS.forEach((v) => { $(v).hidden = v !== id; });

// Free plan limits (the database enforces the same ones).
const FREE = { platforms: 1, streams: 3, openGoals: 1, months: 3 };
const PLATFORMS = ['YouTube', 'TikTok', 'Instagram', 'X', 'Other'];
const STREAM_IDEAS = ['Brand deals', 'Affiliate', 'Digital products', 'Ad revenue', 'Coaching', 'Memberships', 'Ad consulting', 'In-person events'];
const COLORS = ['#2f6fde', '#e8833a', '#8fb3ef', '#1f8a4c', '#b04fb5', '#c9a227', '#5d6472', '#d1495b'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return String(v).trim() === '' || Number.isNaN(n) ? null : n;
};
const int = (n) => (n == null ? '' : Math.round(n).toLocaleString('en-US'));
const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
const monthKey = (d) => d.slice(0, 7); // '2026-11-01' -> '2026-11'
const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
const shortMonth = (key) => MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3);
const dateName = (d) => monthName(d.slice(0, 7));
const addMonths = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const sum = (xs) => xs.reduce((a, b) => a + (Number(b) || 0), 0);
const change = (n, unit = '') => {
  if (n == null || n === 0) return '';
  return `<span class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : '−'}${int(Math.abs(n))}${unit}</span>`;
};

let toastTimer;
function toast(text, bad = false) {
  const t = $('toast');
  t.textContent = text;
  t.className = 'toast' + (bad ? ' bad' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}

const ICON = {
  logo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>',
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
  lock: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7a5b0e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>',
  tick: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1f7a45" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  goal: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8a7440" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
};
const PLATFORM_LOOK = {
  YouTube: ['#fdecec', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c4302b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/></svg>'],
  TikTok: ['#eef0f3', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14171f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v11a4 4 0 11-4-4"/><path d="M14 3c0 3 2 5 5 5"/></svg>'],
  Instagram: ['#fcebf4', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b5307a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>'],
  X: ['#eef0f3', '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14171f" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>'],
  Other: ['#e9f0fc', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2f6fde" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>'],
};
const platformIcon = (p) => { const [bg, svg] = PLATFORM_LOOK[p] || PLATFORM_LOOK.Other; return `<span class="platform-icon" style="background:${bg}">${svg}</span>`; };

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
let sb;
const S = {
  session: null, profile: null, platforms: [], streams: [], goals: [], months: [], stats: [], income: [],
  ui: { showAchieved: false, editing: null, buying: null },
};

async function loadAll() {
  const q = (t, order = 'sort_order') => sb.from(t).select('*').order(order).order('created_at');
  const [profile, platforms, streams, goals, months, stats, income] = await Promise.all([
    sb.from('profiles').select('*').single(),
    q('platforms'), q('streams'), q('goals'),
    sb.from('months').select('*').order('month', { ascending: false }),
    sb.from('platform_stats').select('*'),
    sb.from('stream_income').select('*'),
  ]);
  for (const r of [profile, platforms, streams, goals, months, stats, income]) if (r.error) throw r.error;
  Object.assign(S, {
    profile: profile.data, platforms: platforms.data, streams: streams.data, goals: goals.data,
    months: months.data, stats: stats.data, income: income.data,
  });
}

const isPro = () => !!S.profile?.is_pro;
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: S.profile?.currency || 'USD', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const taxRate = () => Number(S.profile?.tax_rate || 0) / 100;

// Months newest first, each with its totals.
function monthRows() {
  return S.months.map((m) => {
    const inc = S.income.filter((r) => r.month_id === m.id);
    const st = S.stats.filter((r) => r.month_id === m.id);
    const total = sum(inc.map((r) => r.amount));
    return {
      ...m, key: monthKey(m.month), total, afterTax: total * (1 - taxRate()),
      byStream: Object.fromEntries(inc.map((r) => [r.stream_id, Number(r.amount)])),
      byPlatform: Object.fromEntries(st.map((r) => [r.platform_id, r])),
    };
  });
}

// After-tax money fills open goals in order; bought goals have used their price.
function goalProgress(rows) {
  const earned = sum(rows.map((r) => r.afterTax));
  const spent = sum(S.goals.filter((g) => g.bought_on).map((g) => g.bought_price ?? g.price));
  let left = Math.max(earned - spent, 0);
  const open = S.goals.filter((g) => !g.bought_on);
  const filled = open.map((g) => {
    const saved = Math.min(Number(g.price), left);
    left -= saved;
    return { ...g, saved, pct: g.price > 0 ? Math.min(100, Math.round((saved / g.price) * 100)) : 100 };
  });
  const bought = S.goals.filter((g) => g.bought_on).sort((a, b) => (a.bought_on < b.bought_on ? 1 : -1));
  return { open: filled, bought, left };
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
function renderTop(route) {
  $('top').innerHTML = `
    <a class="brand" href="#/"><span class="brand-mark">${ICON.logo}</span>Growth and Goals</a>
    <nav class="nav" aria-label="Main"><a href="#/" class="${route === 'dashboard' ? 'on' : ''}">Dashboard</a></nav>
    ${isPro() ? '<span class="pill">Pro</span>' : '<a class="pill" href="#/settings">Free plan · Upgrade</a>'}
    <a class="gear ${route === 'settings' ? 'on' : ''}" href="#/settings" aria-label="Settings" style="color:${route === 'settings' ? '#14171f' : '#5d6472'}">${ICON.gear}</a>`;
}

function route() {
  if (!S.session || !S.profile) return;
  const hash = location.hash.replace(/^#\/?/, '');
  const [name, query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  const needsSetup = S.platforms.length === 0 && S.streams.length === 0;
  let r = name || 'dashboard';
  if (needsSetup) r = 'setup';
  else if (r === 'setup') r = 'dashboard';
  const views = { setup: viewSetup, dashboard: viewDashboard, log: viewLog, goals: viewGoals, settings: viewSettings };
  (views[r] || viewDashboard)(params);
  $('v-app').querySelector('.top').hidden = r === 'setup';
  if (r !== 'setup') renderTop(r);
  show('v-app');
}
function go(path) {
  if (location.hash === path) route(); else location.hash = path;
  window.scrollTo(0, 0);
}
const main = (html) => { $('main').innerHTML = html; };

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------
function viewSetup() {
  main(`
  <div class="wrap" style="max-width: 640px">
  <form class="page" data-form="setup" style="gap: 20px">
    <div class="brand" style="margin-top: 8px"><span class="brand-mark">${ICON.logo}</span>Growth and Goals</div>
    <div>
      <h1>Let's set up your tracker</h1>
      <p class="sub" style="margin-top: 8px; font-size: 16px">Three quick steps. You can change all of this later in Settings.</p>
    </div>
    <section class="card pad">
      <div style="display:flex;align-items:center;gap:12px"><span class="num">1</span><h2>Your platform</h2></div>
      <fieldset style="border:0;margin:0;padding:0">
        <legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Platform</legend>
        <div class="chips">${PLATFORMS.map((p, i) => `<label class="chip-radio"><input type="radio" name="platform" value="${p}" ${i === 0 ? 'checked' : ''}><span class="chip">${p}</span></label>`).join('')}</div>
      </fieldset>
      <div><label class="field" for="acct">Account name</label><input class="inp" id="acct" name="account" required placeholder="@yourchannel"></div>
      <p class="sub">Each month you'll log followers and views for this account. ${isPro() ? 'You can add more platforms in Settings.' : 'Free tracks 1 platform; add more with Pro.'}</p>
    </section>
    <section class="card pad">
      <div style="display:flex;align-items:center;gap:12px"><span class="num">2</span><h2>Where your money comes from</h2></div>
      <p class="sub">Name up to 3 revenue streams. Tap a suggestion or type your own.</p>
      <div class="chips">${STREAM_IDEAS.map((s) => `<button class="chip" type="button" data-act="suggest" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      ${[1, 2, 3].map((i) => `<div><label class="field" for="s${i}">Stream ${i}</label><input class="inp" id="s${i}" name="stream${i}" ${i === 1 ? 'required' : ''}></div>`).join('')}
      <p class="sub">${isPro() ? 'Add more streams any time in Settings.' : 'Need more than 3? Pro has unlimited streams.'}</p>
    </section>
    <section class="card pad">
      <div style="display:flex;align-items:center;gap:12px"><span class="num">3</span><h2>Taxes and your first goal</h2></div>
      <div class="fields">
        <div><label class="field" for="cur">Currency</label>${currencySelect('cur', 'currency', S.profile.currency)}</div>
        <div><label class="field" for="tax">Set aside for tax</label><div style="display:flex;align-items:center;gap:8px"><input class="inp" id="tax" name="tax" inputmode="decimal" value="30"><strong>%</strong></div></div>
      </div>
      <p class="sub">This part of your income is kept aside and never counts toward your goal. Use 0 to turn it off.</p>
      <div style="height:1px;background:#eef0f3"></div>
      <div class="fields">
        <div style="flex:2 1 260px"><label class="field" for="gname">What are you saving for?</label><input class="inp" id="gname" name="goal" required placeholder="e.g. New camera"></div>
        <div><label class="field" for="gprice">Price</label><input class="inp" id="gprice" name="price" inputmode="decimal" required placeholder="5,000"></div>
      </div>
      <p class="sub">Your after-tax income fills this goal. ${isPro() ? 'You can add more goals later.' : 'Pro lets you add more goals with pictures.'}</p>
    </section>
    <div style="display:flex;justify-content:flex-end"><button class="btn primary" type="submit">Finish setup</button></div>
  </form></div>`);
}

function currencySelect(id, name, value) {
  const list = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'JPY', 'INR', 'BRL', 'MXN', 'ZAR', 'SGD'];
  return `<select class="inp" id="${id}" name="${name}">${list.map((c) => `<option ${c === value ? 'selected' : ''}>${c}</option>`).join('')}</select>`;
}

async function saveSetup(f) {
  const d = new FormData(f);
  const streams = [1, 2, 3].map((i) => String(d.get(`stream${i}`) || '').trim()).filter(Boolean);
  const tax = num(d.get('tax'));
  const price = num(d.get('price'));
  if (tax == null || tax < 0 || tax > 100) return toast('Tax must be a number from 0 to 100.', true);
  if (price == null || price < 0) return toast('Enter the goal price as a number.', true);
  const uid = S.session.user.id;
  const steps = [
    () => sb.from('profiles').update({ currency: d.get('currency'), tax_rate: tax }).eq('id', uid),
    () => sb.from('platforms').insert({ platform: d.get('platform'), account_name: String(d.get('account')).trim() }),
    () => sb.from('streams').insert(streams.map((name, i) => ({ name, sort_order: i }))),
    () => sb.from('goals').insert({ name: String(d.get('goal')).trim(), price }),
  ];
  for (const s of steps) { const { error } = await s(); if (error) throw error; }
  await loadAll();
  toast('All set. Log your first month whenever you are ready.');
  go('#/');
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function viewDashboard() {
  const rows = monthRows();
  const pro = isPro();
  const last = rows[0];
  const prev = rows[1];
  const windowN = pro ? 12 : FREE.months;
  const recent = rows.slice(0, windowN);
  const { open, bought } = goalProgress(rows);
  const goal = open[0];
  const nextKey = last ? addMonths(last.key, 1) : addMonths(thisMonth(), -1);
  const shownHistory = pro ? rows : rows.slice(0, FREE.months);
  const hiddenCount = rows.length - shownHistory.length;

  const empty = !last;
  const stat = (label, value, note, cls = '') => `<div class="card ${cls}"><p class="lbl">${label}</p><p class="big">${value}</p><p class="sub">${note}</p></div>`;

  main(`<div class="wrap page">
  <div class="page-head">
    <div><h1>Dashboard</h1><p class="sub" style="margin-top:6px;font-size:15px">${empty ? 'No months logged yet' : `Last month logged: ${monthName(last.key)}`}</p></div>
    <a class="btn primary" href="#/log?m=${nextKey}">+ Log a month</a>
  </div>

  ${empty ? `<section class="card pad" style="align-items:flex-start"><h2>Log your first month</h2><p class="sub">Enter last month's followers, views and income. Your dashboard and goal fill in from there.</p><a class="btn primary" href="#/log?m=${nextKey}">Log ${monthName(nextKey)}</a></section>` : `
  <section class="section">
    <h2>Last month</h2>
    <div class="row-wrap">
      ${stat('Income', money(last.total), prev ? `${change(pct(last.total, prev.total), '%') || 'Same as'} ${pct(last.total, prev.total) ? 'vs' : ''} ${shortMonth(prev.key)}` : monthName(last.key))}
      ${stat(`Set aside for tax (${Number(S.profile.tax_rate)}%)`, money(last.total - last.afterTax), 'Keep this, don\'t spend it')}
      <div class="card good"><p class="lbl" style="color:#1f5e3a">After tax: goes to your goal</p><p class="big" style="color:#14532d">${money(last.afterTax)}</p><p class="sub" style="color:#1f5e3a">${goal ? `Added to ${esc(goal.name)}` : 'Add a goal to put it to work'}</p></div>
    </div>
  </section>`}

  <section class="section">
    <h2>Revenue streams</h2>
    <div class="row-wrap">
      ${S.streams.map((s) => stat(esc(s.name), money(last?.byStream[s.id] || 0), `Last ${Math.min(windowN, recent.length || windowN)} months: ${money(sum(recent.map((r) => r.byStream[s.id] || 0)))}`)).join('')}
    </div>
  </section>

  <section class="section">
    <div class="section-head"><h2>Platforms</h2><a href="#/settings" style="font-size:14px;font-weight:600">+ Add another platform</a></div>
    ${S.platforms.map((p) => {
      const a = last?.byPlatform[p.id];
      const b = prev?.byPlatform[p.id];
      const fDelta = a?.followers != null && b?.followers != null ? a.followers - b.followers : null;
      const vPct = a?.views != null && b?.views ? pct(a.views, b.views) : null;
      return `<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;gap:24px">
        <div style="display:flex;align-items:center;gap:12px;flex:1 1 200px">${platformIcon(p.platform)}<div><p style="font-weight:600">${esc(p.platform)}</p><p class="sub">${esc(p.account_name)}</p></div></div>
        <div style="flex:1 1 160px"><p class="lbl">Followers</p><p style="margin-top:4px;font-size:22px;font-weight:700">${a?.followers != null ? int(a.followers) : '–'} <span style="font-size:13px">${change(fDelta)}</span></p></div>
        <div style="flex:1 1 160px"><p class="lbl">Views</p><p style="margin-top:4px;font-size:22px;font-weight:700">${a?.views != null ? int(a.views) : '–'} <span style="font-size:13px">${change(vPct, '%')}</span></p></div>
      </div>`;
    }).join('')}
  </section>

  <section class="section">
    <div class="section-head"><h2>${pro && open.length > 1 ? 'Your goals' : 'Your goal'}</h2><a href="#/goals" style="font-size:14px;font-weight:600">Manage goals</a></div>
    ${goal ? (pro ? open : [goal]).map((g) => goalCard(g)).join('') : `<div class="card pad" style="align-items:flex-start"><p class="sub">No goal yet. What are you saving for?</p><a class="btn" href="#/goals">Add a goal</a></div>`}
    ${bought.length ? `<div><button class="btn link" type="button" data-act="toggle-achieved">${S.ui.showAchieved ? 'Hide achieved goals' : `Show achieved goals (${bought.length})`}</button></div>` : ''}
    ${S.ui.showAchieved ? bought.map(boughtCard).join('') : ''}
  </section>

  <section class="section">
    <h2>Monthly income</h2>
    ${pro ? chartPro(rows.slice(0, 12).reverse()) : chartLocked()}
  </section>

  ${empty ? '' : `<section class="section">
    <h2>History</h2>
    <div class="card" style="padding:8px 20px">
      ${shownHistory.map((r) => `<div class="muted-row"><a href="#/log?m=${r.key}" style="font-weight:600;color:#14171f">${monthName(r.key)}</a><span>${money(r.total)} <span class="sub">· after tax ${money(r.afterTax)}</span></span></div>`).join('')}
    </div>
    ${hiddenCount > 0 ? `<p class="sub">You have ${hiddenCount} older month${hiddenCount === 1 ? '' : 's'} saved. <a href="#/settings" style="font-weight:600">Upgrade to Pro</a> to see all of them.</p>` : ''}
  </section>`}
  </div>`);
}

function goalCard(g, withActions = false, index = 0, count = 1) {
  return `<div class="card" style="display:flex;flex-wrap:wrap;gap:24px;align-items:center">
    <div class="goal-pic ${withActions ? 'sm' : ''}">${ICON.goal}${isPro() ? '' : '<div style="margin-top:6px">Pictures with Pro</div>'}</div>
    <div style="flex:1 1 300px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap">
        <p style="font-size:${withActions ? 18 : 20}px;font-weight:700">${esc(g.name)}</p>
        <p style="font-size:15px"><strong>${money(g.saved)}</strong> <span class="sub">of ${money(g.price)}</span></p>
      </div>
      <div class="bar"><div style="width:${g.pct}%"></div></div>
      <p class="sub">${g.pct >= 100 ? 'Fully funded. Mark it as bought when you get it.' : g.saved > 0 ? `${g.pct}% there · ${money(g.price - g.saved)} to go` : index > 0 ? 'Starts filling when the goal above is reached' : `${money(g.price)} to go`}</p>
    </div>
    ${withActions ? `<div class="btns">
      ${isPro() && count > 1 ? `<button class="btn" type="button" data-act="goal-up" data-id="${g.id}" ${index === 0 ? 'disabled' : ''} aria-label="Move ${esc(g.name)} up">↑</button><button class="btn" type="button" data-act="goal-down" data-id="${g.id}" ${index === count - 1 ? 'disabled' : ''} aria-label="Move ${esc(g.name)} down">↓</button>` : ''}
      <button class="btn" type="button" data-act="edit" data-id="goal:${g.id}">Edit</button>
      <button class="btn" type="button" data-act="buy" data-id="${g.id}">Mark as bought</button>
    </div>` : ''}
  </div>`;
}

function boughtCard(g) {
  return `<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">
    <span class="tick">${ICON.tick}</span>
    <div style="flex:1 1 260px"><p style="font-weight:700">${esc(g.name)}</p><p class="sub">Bought ${dateName(g.bought_on)} for ${money(g.bought_price ?? g.price)}</p></div>
    <span style="font-weight:600;color:#1f7a45">Goal reached</span>
  </div>`;
}

function chartPro(rows) {
  if (!rows.length) return '<div class="card"><p class="sub">Your chart appears once you log a month.</p></div>';
  const max = Math.max(...rows.map((r) => r.total), 1);
  return `<div class="card chart" style="display:flex;flex-direction:column;gap:12px">
    <div class="legend">${S.streams.map((s, i) => `<span><i style="background:${COLORS[i % COLORS.length]}"></i>${esc(s.name)}</span>`).join('')}</div>
    <div class="bars" role="img" aria-label="Monthly income by stream for the last ${rows.length} months">
      ${rows.map((r) => `<div title="${monthName(r.key)}: ${money(r.total)}">${S.streams.map((s, i) => {
        const v = r.byStream[s.id] || 0;
        return v > 0 ? `<div style="height:${Math.max(2, (v / max) * 200)}px;background:${COLORS[i % COLORS.length]}"></div>` : '';
      }).join('')}</div>`).join('')}
    </div>
    <div class="bar-labels">${rows.map((r) => `<span>${shortMonth(r.key)}</span>`).join('')}</div>
  </div>`;
}

function chartLocked() {
  const fake = [60, 45, 70, 85, 80, 100, 95, 115, 110, 125, 140, 165];
  return `<div class="card chart">
    <div class="blurred" aria-hidden="true" style="display:flex;flex-direction:column;gap:12px">
      <div class="legend"><span><i style="background:#2f6fde"></i>Stream</span><span><i style="background:#e8833a"></i>Stream</span><span><i style="background:#8fb3ef"></i>Stream</span></div>
      <div class="bars">${fake.map((h) => `<div><div style="height:${h * 0.5}px;background:#2f6fde"></div><div style="height:${h * 0.3}px;background:#e8833a"></div><div style="height:${h * 0.2}px;background:#8fb3ef"></div></div>`).join('')}</div>
    </div>
    <div class="lock"><div class="lock-card">
      ${ICON.lock}
      <p style="margin:8px 0 4px;font-size:17px;font-weight:700">Charts are part of Pro</p>
      <p class="sub" style="margin-bottom:16px">See every stream, month by month, for all your history.</p>
      <a class="btn dark" href="#/settings">Get Pro · $29 once</a>
    </div></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Log a month
// ---------------------------------------------------------------------------
function viewLog(params) {
  const rows = monthRows();
  const logged = new Map(rows.map((r) => [r.key, r]));
  const latest = rows[0]?.key;
  let key = params.get('m') || (latest ? addMonths(latest, 1) : addMonths(thisMonth(), -1));
  if (!/^\d{4}-\d{2}$/.test(key)) key = addMonths(thisMonth(), -1);
  const cur = logged.get(key);
  const before = rows.find((r) => r.key < key);

  // Month choices: the last 24 months up to this month, plus any logged earlier.
  const keys = new Set([key, ...rows.map((r) => r.key)]);
  for (let i = 0; i < 24; i++) keys.add(addMonths(thisMonth(), -i));
  const options = [...keys].sort().reverse();

  main(`<div class="wrap page" style="gap:24px">
  <form data-form="log" style="display:contents">
  <div class="page-head">
    <div><h1>Log a month</h1><p class="sub" style="margin-top:6px;font-size:15px">Enter your numbers once the month is over. You can edit any month later.</p></div>
    <div style="min-width:220px"><label class="field" for="month">Month</label>
      <select class="inp" id="month" name="month" data-act="pick-month" style="font-weight:600">${options.map((k) => `<option value="${k}" ${k === key ? 'selected' : ''}>${monthName(k)}${logged.has(k) ? ' (logged)' : ''}</option>`).join('')}</select>
    </div>
  </div>
  <div class="split">
    <div class="main-col">
      ${S.platforms.map((p) => {
        const v = cur?.byPlatform[p.id];
        const b = before?.byPlatform[p.id];
        return `<section class="card pad">
          <div style="display:flex;align-items:center;gap:12px">${platformIcon(p.platform)}<div><h2>${esc(p.platform)}</h2><p class="sub">${esc(p.account_name)}</p></div></div>
          <div class="fields">
            <div><label class="field" for="f-${p.id}">Followers at month end</label><input class="inp" id="f-${p.id}" name="f:${p.id}" inputmode="numeric" value="${v?.followers != null ? int(v.followers) : ''}">${b?.followers != null ? `<p class="sub small" style="margin-top:6px">${monthName(before.key)}: ${int(b.followers)}</p>` : ''}</div>
            <div><label class="field" for="v-${p.id}">Views this month</label><input class="inp" id="v-${p.id}" name="v:${p.id}" inputmode="numeric" value="${v?.views != null ? int(v.views) : ''}">${b?.views != null ? `<p class="sub small" style="margin-top:6px">${monthName(before.key)}: ${int(b.views)}</p>` : ''}</div>
          </div>
        </section>`;
      }).join('')}
      <section class="card pad">
        <h2>Income this month</h2>
        <p class="sub">Before tax. Leave a stream empty if it earned nothing.</p>
        ${S.streams.map((s) => `<div><label class="field" for="i-${s.id}">${esc(s.name)}</label><input class="inp" id="i-${s.id}" name="i:${s.id}" inputmode="decimal" data-act="recalc" value="${cur?.byStream[s.id] ? int(cur.byStream[s.id]) : ''}"></div>`).join('')}
      </section>
    </div>
    <aside class="card pad">
      <h2>${monthName(key).split(' ')[0]} at a glance</h2>
      <div>
        <div class="muted-row"><span>Total income</span><strong id="sum-total"></strong></div>
        <div class="muted-row"><span>Set aside for tax (${Number(S.profile.tax_rate)}%)</span><strong id="sum-tax"></strong></div>
        <div class="muted-row"><span>After tax</span><strong id="sum-after" style="color:#1f7a45"></strong></div>
      </div>
      <p class="sub small">Your tax rate is ${Number(S.profile.tax_rate)}%. You can change it in <a href="#/settings" style="font-weight:600">Settings</a>.</p>
      <div class="card good" style="padding:14px"><p id="sum-goal" style="font-size:14px;color:#14532d;line-height:1.5"></p></div>
      <button class="btn primary" type="submit">Save ${monthName(key).split(' ')[0]}</button>
      ${cur ? `<button class="btn danger" type="button" data-act="delete-month" data-id="${cur.id}">Delete this month</button>` : ''}
    </aside>
  </div>
  </form></div>`);
  recalc();
}

function recalc() {
  const form = document.querySelector('[data-form="log"]');
  if (!form) return;
  const total = sum(S.streams.map((s) => num(form.elements[`i:${s.id}`]?.value) || 0));
  const after = total * (1 - taxRate());
  $('sum-total').textContent = money(total);
  $('sum-tax').textContent = money(total - after);
  $('sum-after').textContent = money(after);
  // Goal effect: progress without this month vs with it.
  const key = form.elements.month.value;
  const others = monthRows().filter((r) => r.key !== key);
  const without = goalProgress(others).open[0];
  const withIt = goalProgress([...others, { afterTax: after }]).open[0];
  $('sum-goal').innerHTML = withIt
    ? `<strong>${money(after)}</strong> goes to your goals. ${esc(withIt.name)} goes from ${without.pct}% to ${withIt.pct}%.`
    : `<strong>${money(after)}</strong> after tax. Add a goal to put it to work.`;
}

async function saveLog(f) {
  const key = f.elements.month.value;
  const uid = S.session.user.id;
  const { data: m, error } = await sb.from('months').upsert({ user_id: uid, month: `${key}-01` }, { onConflict: 'user_id,month' }).select().single();
  if (error) throw error;
  const stats = S.platforms.map((p) => ({ month_id: m.id, platform_id: p.id, user_id: uid, followers: num(f.elements[`f:${p.id}`].value), views: num(f.elements[`v:${p.id}`].value) }));
  const income = S.streams.map((s) => ({ month_id: m.id, stream_id: s.id, user_id: uid, amount: num(f.elements[`i:${s.id}`].value) || 0 }));
  if (stats.some((r) => (r.followers ?? 0) < 0 || (r.views ?? 0) < 0) || income.some((r) => r.amount < 0)) return toast('Numbers can\'t be negative.', true);
  const r1 = await sb.from('platform_stats').upsert(stats, { onConflict: 'month_id,platform_id' });
  if (r1.error) throw r1.error;
  const r2 = await sb.from('stream_income').upsert(income, { onConflict: 'month_id,stream_id' });
  if (r2.error) throw r2.error;
  await loadAll();
  toast(`${monthName(key)} saved.`);
  go('#/');
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------
function viewGoals() {
  const { open, bought } = goalProgress(monthRows());
  const pro = isPro();
  const canAdd = pro || open.length < FREE.openGoals;
  const ed = S.ui.editing;
  main(`<div class="wrap narrow page" style="gap:24px">
  <div class="page-head">
    <div><h1>Goals</h1><p class="sub" style="margin-top:6px;font-size:15px">Your after-tax money fills your goals from the top down.${pro ? ' Use the arrows to change the order.' : ''}</p></div>
    ${canAdd && ed !== 'goal:new' ? '<button class="btn primary" type="button" data-act="edit" data-id="goal:new">+ Add goal</button>' : ''}
  </div>
  ${ed === 'goal:new' ? goalForm() : ''}
  <section class="section">
    <h2>Saving for</h2>
    ${open.length ? open.map((g, i) => (ed === `goal:${g.id}` ? goalForm(g) : S.ui.buying === g.id ? buyForm(g) : goalCard(g, true, i, open.length))).join('') : '<div class="card"><p class="sub">No open goals. Add one to start filling it.</p></div>'}
  </section>
  ${!pro ? `<div class="card pro" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">${ICON.lock}<div style="flex:1 1 320px"><p style="font-weight:700">Saving for more than one thing?</p><p class="sub">Pro gives you unlimited goals, funded in the order you choose.</p></div><a class="btn dark" href="#/settings">Get Pro · $29 once</a></div>` : ''}
  ${bought.length ? `<section class="section"><h2>Bought</h2>${bought.map(boughtCard).join('')}</section>` : ''}
  </div>`);
}

function goalForm(g) {
  return `<form class="card pad" data-form="goal" data-id="${g ? g.id : ''}">
    <h2>${g ? 'Edit goal' : 'New goal'}</h2>
    <div class="fields">
      <div style="flex:2 1 260px"><label class="field" for="gn">Name</label><input class="inp" id="gn" name="name" required value="${esc(g?.name || '')}"></div>
      <div><label class="field" for="gp">Price</label><input class="inp" id="gp" name="price" inputmode="decimal" required value="${g ? int(g.price) : ''}"></div>
    </div>
    <div class="btns"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="cancel">Cancel</button>${g ? `<button class="btn danger" type="button" data-act="delete-goal" data-id="${g.id}" style="margin-left:auto">Delete goal</button>` : ''}</div>
  </form>`;
}

function buyForm(g) {
  const today = new Date().toISOString().slice(0, 10);
  return `<form class="card pad" data-form="buy" data-id="${g.id}">
    <h2>Mark ${esc(g.name)} as bought</h2>
    <div class="fields">
      <div><label class="field" for="bp">What did you pay?</label><input class="inp" id="bp" name="price" inputmode="decimal" required value="${int(g.price)}"></div>
      <div><label class="field" for="bd">When?</label><input class="inp" id="bd" name="date" type="date" required value="${today}"></div>
    </div>
    <p class="sub">The price comes out of your saved money; anything left over flows to your next goal.</p>
    <div class="btns"><button class="btn primary" type="submit">Mark as bought</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>
  </form>`;
}

async function moveGoal(id, dir) {
  const open = S.goals.filter((g) => !g.bought_on);
  const i = open.findIndex((g) => g.id === id);
  const j = i + dir;
  if (j < 0 || j >= open.length) return;
  // Re-number everything so the order is always clean.
  const order = open.map((g) => g.id);
  [order[i], order[j]] = [order[j], order[i]];
  for (const [n, gid] of order.entries()) {
    const { error } = await sb.from('goals').update({ sort_order: n }).eq('id', gid);
    if (error) throw error;
  }
  await loadAll();
  route();
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function viewSettings() {
  const pro = isPro();
  const ed = S.ui.editing;
  const canPlatform = pro || S.platforms.length < FREE.platforms;
  const canStream = pro || S.streams.length < FREE.streams;
  const proTag = '<span style="font-size:13px;font-weight:600;color:#7a5b0e">Pro</span>';

  const itemRow = (kind, item, label) => (ed === `${kind}:${item.id}` ? itemForm(kind, item) : `<div class="muted-row"><span>${label}</span><div class="btns"><button class="btn" type="button" data-act="edit" data-id="${kind}:${item.id}">Edit</button></div></div>`);

  main(`<div class="wrap narrow page" style="gap:24px">
  <h1>Settings</h1>

  ${pro ? `<section class="card pad pro"><p style="font-size:13px;font-weight:700;color:#7a5b0e;letter-spacing:.04em">PRO</p><h2 style="font-size:22px">You have Pro. Thank you!</h2><p class="sub">Unlimited platforms, streams and goals, all your history and charts.</p></section>` : `
  <section class="card pad pro">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:16px">
      <div><p style="font-size:13px;font-weight:700;color:#7a5b0e;letter-spacing:.04em">PRO</p><h2 style="margin-top:4px;font-size:22px">$29 once, yours for life</h2></div>
      <button class="btn dark" type="button" data-act="upgrade">Upgrade to Pro</button>
    </div>
    <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:15px;line-height:1.4">
      <li>Unlimited platforms and accounts</li><li>Unlimited revenue streams</li><li>Unlimited goals</li><li>All your history, not just the last 3 months</li><li>Charts</li>
    </ul>
    <div style="height:1px;background:#efdfae"></div>
    <form data-form="redeem">
      <label class="field" for="code">Have a Pro code?</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp" id="code" name="code" required autocomplete="off" spellcheck="false" placeholder="PRO-XXXX-XXXX" style="flex:1 1 220px;width:auto;text-transform:uppercase;letter-spacing:.06em"><button class="btn dark" type="submit">Redeem</button></div>
    </form>
  </section>`}

  <section class="card pad">
    <h2>Platforms</h2>
    <div>
      ${S.platforms.map((p) => itemRow('platform', p, `<strong>${esc(p.platform)}</strong> <span class="sub">· ${esc(p.account_name)}</span>`)).join('')}
      ${ed === 'platform:new' ? itemForm('platform') : `<div class="muted-row"><span class="sub">Add another platform</span>${canPlatform ? '<button class="btn" type="button" data-act="edit" data-id="platform:new">Add</button>' : proTag}</div>`}
    </div>
  </section>

  <section class="card pad">
    <h2>Revenue streams</h2>
    <div>
      ${S.streams.map((s) => itemRow('stream', s, `<strong>${esc(s.name)}</strong>`)).join('')}
      ${ed === 'stream:new' ? itemForm('stream') : `<div class="muted-row"><span class="sub">Add a stream</span>${canStream ? '<button class="btn" type="button" data-act="edit" data-id="stream:new">Add</button>' : proTag}</div>`}
    </div>
  </section>

  <form class="card pad" data-form="money">
    <h2>Money</h2>
    <div class="fields">
      <div><label class="field" for="cur">Currency</label>${currencySelect('cur', 'currency', S.profile.currency)}</div>
      <div><label class="field" for="tax">Set aside for tax</label><div style="display:flex;align-items:center;gap:8px"><input class="inp" id="tax" name="tax" inputmode="decimal" value="${Number(S.profile.tax_rate)}"><strong>%</strong></div></div>
    </div>
    <div><button class="btn primary" type="submit">Save</button></div>
  </form>

  <section class="card pad">
    <h2>Account</h2>
    <div>
      <div class="muted-row"><span>Email</span><strong>${esc(S.session.user.email)}</strong></div>
      <div class="muted-row"><label for="opt" style="font-size:15px">Send me product updates and tips</label><input id="opt" type="checkbox" data-act="optin" style="width:20px;height:20px" ${S.profile.marketing_opt_in ? 'checked' : ''}></div>
      <div class="muted-row"><span>Download all my data (CSV)</span><button class="btn" type="button" data-act="csv">Download</button></div>
      <div class="muted-row"><span>Sign out on this device</span><button class="btn" type="button" data-act="signout">Sign out</button></div>
      <div class="muted-row"><span><span style="font-weight:600;color:#b3261e">Delete my account</span><br><span class="sub">We'll email you a link to confirm. Nothing is deleted until you click it.<br>Then all your data is removed for good.</span></span><button class="btn danger" type="button" data-act="delete-request">Email me a delete link</button></div>
    </div>
  </section>
  </div>`);
}

function itemForm(kind, item) {
  const isP = kind === 'platform';
  return `<form class="muted-row" data-form="${kind}" data-id="${item ? item.id : ''}" style="align-items:flex-end">
    <div class="fields" style="flex:1 1 360px">
      ${isP ? `<div><label class="field" for="pp">Platform</label><select class="inp" id="pp" name="platform">${PLATFORMS.map((p) => `<option ${p === item?.platform ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div><label class="field" for="pa">Account name</label><input class="inp" id="pa" name="account" required value="${esc(item?.account_name || '')}"></div>`
    : `<div><label class="field" for="sn">Stream name</label><input class="inp" id="sn" name="name" required value="${esc(item?.name || '')}"></div>`}
    </div>
    <div class="btns"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="cancel">Cancel</button>
    ${item ? `<button class="btn danger" type="button" data-act="delete-item" data-id="${kind}:${item.id}">Delete</button>` : ''}</div>
  </form>`;
}

function downloadCsv() {
  const rows = monthRows().slice().reverse();
  const head = ['Month', ...S.platforms.flatMap((p) => [`${p.platform} ${p.account_name} followers`, `${p.platform} ${p.account_name} views`]), ...S.streams.map((s) => s.name), 'Total income', `Tax (${Number(S.profile.tax_rate)}%)`, 'After tax'];
  const lines = rows.map((r) => [
    r.key,
    ...S.platforms.flatMap((p) => [r.byPlatform[p.id]?.followers ?? '', r.byPlatform[p.id]?.views ?? '']),
    ...S.streams.map((s) => r.byStream[s.id] ?? 0),
    r.total, Math.round((r.total - r.afterTax) * 100) / 100, Math.round(r.afterTax * 100) / 100,
  ]);
  const cell = (v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [head, ...lines].map((l) => l.map(cell).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `growth-and-goals-${thisMonth()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---------------------------------------------------------------------------
// Delete account (two steps: request by email, confirm after the link)
// ---------------------------------------------------------------------------
async function requestDelete() {
  if (!confirm('We\'ll email you a link. Opening it lets you delete your account and all your data. Continue?')) return;
  const r = await sb.rpc('request_account_deletion');
  if (r.error) throw r.error;
  const { error } = await sb.auth.signInWithOtp({
    email: S.session.user.email,
    options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}${location.pathname}?confirm=delete` },
  });
  if (error) throw error;
  toast('Check your email for the link. It works for 1 hour.');
}

function showDeleteConfirm() {
  $('message-box').innerHTML = `
    <div class="brand"><span class="brand-mark">${ICON.logo}</span>Growth and Goals</div>
    <h1>Delete your account?</h1>
    <p class="sub">This removes your account and all your months, goals and settings for good. It can't be undone.</p>
    <div class="btns" style="flex-direction:column">
      <button class="btn danger" type="button" data-act="delete-confirm" style="width:100%">Yes, delete everything</button>
      <a class="btn" href="${location.pathname}" style="width:100%">Keep my account</a>
    </div>
    <div class="msg" id="m-delete" role="status"></div>`;
  show('v-message');
}

async function confirmDelete(btn) {
  btn.disabled = true;
  const { error } = await sb.rpc('delete_my_account');
  if (error) {
    btn.disabled = false;
    $('m-delete').className = 'msg bad';
    $('m-delete').textContent = /not_requested|link_not_used/.test(error.message)
      ? 'This link has expired or was already used. Ask for a new one in Settings.'
      : 'Something went wrong. Please try again.';
    return;
  }
  await sb.auth.signOut();
  history.replaceState(null, '', location.pathname);
  $('message-box').innerHTML = `<div class="brand"><span class="brand-mark">${ICON.logo}</span>Growth and Goals</div><h1>Your account is deleted</h1><p class="sub">All your data has been removed. Thanks for trying Growth and Goals.</p>`;
  show('v-message');
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
async function busy(el, fn) {
  const btns = el?.querySelectorAll ? [...el.querySelectorAll('button')] : [el];
  btns.forEach((b) => b && (b.disabled = true));
  try { await fn(); } catch (e) {
    console.error(e);
    const m = String(e?.message || e);
    toast(m.includes('free_limit') ? 'That needs Pro on the free plan.' : 'Something went wrong. Please try again.', true);
  } finally { btns.forEach((b) => b && (b.disabled = false)); }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  const actions = {
    suggest: () => {
      const empty = ['s1', 's2', 's3'].map($).find((i) => !i.value.trim());
      if (empty) empty.value = el.dataset.v; else toast('All 3 streams are filled. Change one by typing over it.');
    },
    'toggle-achieved': () => { S.ui.showAchieved = !S.ui.showAchieved; route(); },
    edit: () => { S.ui.editing = id; S.ui.buying = null; route(); },
    cancel: () => { S.ui.editing = null; S.ui.buying = null; route(); },
    buy: () => { S.ui.buying = id; S.ui.editing = null; route(); },
    'goal-up': () => busy(el, () => moveGoal(id, -1)),
    'goal-down': () => busy(el, () => moveGoal(id, 1)),
    'delete-goal': () => confirm('Delete this goal?') && busy(el, async () => {
      const { error } = await sb.from('goals').delete().eq('id', id); if (error) throw error;
      S.ui.editing = null; await loadAll(); route();
    }),
    'delete-item': () => {
      const [kind, itemId] = id.split(':');
      const what = kind === 'platform' ? 'platform and all its logged followers and views' : 'stream and all its logged income';
      if (!confirm(`Delete this ${what}?`)) return;
      busy(el, async () => {
        const { error } = await sb.from(kind === 'platform' ? 'platforms' : 'streams').delete().eq('id', itemId); if (error) throw error;
        S.ui.editing = null; await loadAll(); route();
      });
    },
    'delete-month': () => confirm('Delete this month\'s numbers?') && busy(el, async () => {
      const { error } = await sb.from('months').delete().eq('id', id); if (error) throw error;
      await loadAll(); toast('Month deleted.'); go('#/');
    }),
    upgrade: () => { toast('Payments open soon. Have a Pro code? Enter it below.'); $('code')?.focus(); },
    csv: downloadCsv,
    signout: () => sb.auth.signOut(),
    'delete-request': () => busy(el, requestDelete),
    'delete-confirm': () => confirmDelete(el),
  };
  if (actions[act]) { e.preventDefault(); actions[act](); }
});

document.addEventListener('change', (e) => {
  const act = e.target.dataset?.act;
  if (act === 'pick-month') go(`#/log?m=${e.target.value}`);
  if (act === 'optin') busy(e.target, async () => {
    const { error } = await sb.from('profiles').update({ marketing_opt_in: e.target.checked }).eq('id', S.session.user.id);
    if (error) throw error;
    S.profile.marketing_opt_in = e.target.checked;
    toast(e.target.checked ? 'You\'ll get product updates and tips.' : 'No more product emails.');
  });
});

document.addEventListener('input', (e) => { if (e.target.dataset?.act === 'recalc') recalc(); });

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (!f || f.id === 'f-signin') return;
  e.preventDefault();
  const d = new FormData(f);
  const id = f.dataset.id;
  const forms = {
    setup: () => saveSetup(f),
    log: () => saveLog(f),
    goal: async () => {
      const price = num(d.get('price'));
      if (price == null || price < 0) return toast('Enter the price as a number.', true);
      const row = { name: String(d.get('name')).trim(), price };
      const r = id
        ? await sb.from('goals').update(row).eq('id', id)
        : await sb.from('goals').insert({ ...row, sort_order: Math.max(-1, ...S.goals.map((g) => g.sort_order)) + 1 });
      if (r.error) throw r.error;
      S.ui.editing = null; await loadAll(); route();
    },
    buy: async () => {
      const price = num(d.get('price'));
      if (price == null || price < 0) return toast('Enter what you paid as a number.', true);
      const { error } = await sb.from('goals').update({ bought_on: d.get('date'), bought_price: price }).eq('id', id);
      if (error) throw error;
      S.ui.buying = null; await loadAll(); toast('Congratulations! Goal reached.'); route();
    },
    platform: async () => {
      const row = { platform: d.get('platform'), account_name: String(d.get('account')).trim() };
      const r = id ? await sb.from('platforms').update(row).eq('id', id) : await sb.from('platforms').insert({ ...row, sort_order: S.platforms.length });
      if (r.error) throw r.error;
      S.ui.editing = null; await loadAll(); route();
    },
    stream: async () => {
      const row = { name: String(d.get('name')).trim() };
      const r = id ? await sb.from('streams').update(row).eq('id', id) : await sb.from('streams').insert({ ...row, sort_order: S.streams.length });
      if (r.error) throw r.error;
      S.ui.editing = null; await loadAll(); route();
    },
    money: async () => {
      const tax = num(d.get('tax'));
      if (tax == null || tax < 0 || tax > 100) return toast('Tax must be a number from 0 to 100.', true);
      const { error } = await sb.from('profiles').update({ currency: d.get('currency'), tax_rate: tax }).eq('id', S.session.user.id);
      if (error) throw error;
      await loadAll(); toast('Saved.'); route();
    },
    redeem: async () => {
      const { data, error } = await sb.rpc('redeem_pro_code', { p_code: d.get('code') });
      if (error) throw error;
      const text = {
        ok: 'Pro is unlocked. Enjoy!',
        already_pro: 'You already have Pro.',
        invalid_code: 'That code isn\'t valid or has already been used.',
        too_many_attempts: 'Too many tries. Please wait an hour and try again.',
      }[data] || 'Something went wrong. Please try again.';
      toast(text, !['ok', 'already_pro'].includes(data));
      if (data === 'ok') { await loadAll(); route(); }
    },
  };
  if (forms[f.dataset.form]) busy(f, forms[f.dataset.form]);
});

window.addEventListener('hashchange', () => { S.ui.editing = null; S.ui.buying = null; route(); });

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function start() {
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return show('v-setup');
  sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const confirmingDelete = new URLSearchParams(location.search).get('confirm') === 'delete';

  sb.auth.onAuthStateChange((_event, session) => {
    setTimeout(async () => {
      const was = S.session?.user?.id;
      S.session = session;
      if (!session) { S.profile = null; if ($('v-message').hidden) show('v-signin'); return; }
      if (confirmingDelete) return showDeleteConfirm();
      if (was === session.user.id && S.profile) return;
      $('main').innerHTML = '<p class="loading">Loading…</p>';
      show('v-app');
      try { await loadAll(); route(); } catch (e) {
        console.error(e);
        $('main').innerHTML = '<p class="loading">Couldn\'t load your data. Please reload the page.</p>';
      }
    }, 0);
  });

  $('f-signin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    $('m-signin').className = 'msg'; $('m-signin').textContent = 'Sending…';
    const email = $('email').value.trim();
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname, data: { marketing_opt_in: $('optin').checked } },
    });
    btn.disabled = false;
    if (error) {
      $('m-signin').className = 'msg bad';
      $('m-signin').textContent = error.status === 429 ? 'Too many requests. Please wait a minute and try again.' : 'Something went wrong sending the link. Please try again.';
      return;
    }
    $('m-signin').textContent = '';
    $('sent-to').textContent = email;
    show('v-sent');
  });
  $('b-back').addEventListener('click', () => show('v-signin'));
}

start();
