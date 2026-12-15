// CreatorTrack: the whole app in one file.
// Screens: setup, dashboard, log a month, goals, settings (hash routes).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.CT_CONFIG || {};
const $ = (id) => document.getElementById(id);
const VIEWS = ['v-setup', 'v-signin', 'v-sent', 'v-message', 'v-app'];
const show = (id) => VIEWS.forEach((v) => { $(v).hidden = v !== id; });

// Free plan limits (the database enforces the same ones).
const FREE = { platforms: 1, streams: 1, openGoals: 1, months: 3 };
const PLATFORMS = ['YouTube', 'TikTok', 'Instagram', 'Facebook', 'Snapchat', 'X', 'Other'];
const platformLabel = (p) => (p === 'X' ? 'X (Twitter)' : p);
const STREAM_IDEAS = ['Brand deals', 'Affiliate', 'Digital products', 'Ad revenue', 'Coaching', 'Memberships', 'Consulting', 'In-person events'];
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
const isYearly = () => S.profile?.goal_mode === 'yearly';
// Income before tax for one calendar year.
const yearIncome = (rows, year) => sum(rows.filter((r) => r.key.startsWith(`${year}-`)).map((r) => r.total));
const thisYear = () => new Date().getFullYear();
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
  Facebook: ['#e9f0fc', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1877f2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h-2a4 4 0 00-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 011-1h2z"/></svg>'],
  Snapchat: ['#fff9cc', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8a7a00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c-3 0-5 2.2-5 5v2.2l-1.6.5c-.5.2-.5.8 0 1l1.4.6c-.6 1.6-1.8 2.8-3.3 3.4.3.8 1.6 1 2.6 1.2.2.6.3 1.2.9 1.2.7 0 1.4-.4 2.6-.2 1.1.2 1.8 1.3 3.4 1.3s2.3-1.1 3.4-1.3c1.2-.2 1.9.2 2.6.2.6 0 .7-.6.9-1.2 1-.2 2.3-.4 2.6-1.2-1.5-.6-2.7-1.8-3.3-3.4l1.4-.6c.5-.2.5-.8 0-1l-1.6-.5V8c0-2.8-2-5-5-5z"/></svg>'],
  X: ['#eef0f3', '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14171f" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>'],
  Other: ['#e9f0fc', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2f6fde" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>'],
};
const platformIcon = (p) => { const [bg, svg] = PLATFORM_LOOK[p] || PLATFORM_LOOK.Other; return `<span class="platform-icon" style="background:${bg}">${svg}</span>`; };

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
let sb;
const S = {
  session: null, profile: null, platforms: [], streams: [], goals: [], months: [], stats: [], income: [], deals: [],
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
  await loadPictures();
  // Brand deals load on their own, so the rest of the app still works if that table isn't there yet.
  const deals = await sb.from('deals').select('*').order('created_at');
  S.deals = deals.error ? [] : deals.data;
  const aff = await sb.rpc('my_affiliate');
  S.aff = aff.error ? null : aff.data;
}

// Goal pictures (Pro) are private files; the app shows them through links that last 12 hours.
const PICS = 'goal-pictures';
async function loadPictures() {
  const old = S.pics || {};
  S.pics = {};
  const paths = S.goals.map((g) => g.image_path).filter(Boolean);
  const need = paths.filter((p) => !old[p]);
  for (const p of paths) if (old[p]) S.pics[p] = old[p];
  if (!need.length) return;
  const r = await sb.storage.from(PICS).createSignedUrls(need, 60 * 60 * 12);
  if (!r.error) for (const x of r.data || []) if (x.signedUrl) S.pics[x.path] = x.signedUrl;
}
// The goal photo as something a share picture can draw (downloaded, so the canvas can still be saved).
const picCache = new Map();
function goalBitmap(path) {
  if (!path) return Promise.resolve(null);
  if (!picCache.has(path)) {
    picCache.set(path, sb.storage.from(PICS).download(path)
      .then(({ data, error }) => (error || !data ? null : createImageBitmap(data)))
      .catch(() => null));
  }
  return picCache.get(path);
}
// Fill a rounded box with the photo, cropped to fit.
function drawPhoto(c, bmp, x, y, w, h, r) {
  c.save(); c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  c.clip();
  const sc = Math.max(w / bmp.width, h / bmp.height);
  c.drawImage(bmp, x + (w - bmp.width * sc) / 2, y + (h - bmp.height * sc) / 2, bmp.width * sc, bmp.height * sc);
  c.restore();
}
const goalPic = (g) => (g?.image_path && S.pics?.[g.image_path] ? `<img src="${esc(S.pics[g.image_path])}" alt="${esc(g.name)}">` : '');

// Phone photos are big: shrink to at most 1200px and save as JPEG.
async function shrinkImage(file, max = 1200) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.85));
    if (!blob) throw new Error('bad_image');
    return blob;
  } catch {
    throw new Error("That picture couldn't be opened. Try a JPG or PNG.");
  } finally { URL.revokeObjectURL(url); }
}

const isPro = () => !!S.profile?.is_pro;
// Pro is $49 once; accounts that signed up through an affiliate link pay $39.
const PRO_PRICE = 49, PRO_PRICE_REFERRED = 39;
const isReferred = () => !!S.profile?.referred_by;
const proPrice = () => (isReferred() ? PRO_PRICE_REFERRED : PRO_PRICE);
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: S.profile?.currency || 'USD', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const currencySymbol = () => (new Intl.NumberFormat('en-US', { style: 'currency', currency: S.profile?.currency || 'USD' }).formatToParts(0).find((x) => x.type === 'currency') || {}).value || '';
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
    <a class="brand" href="#/"><span class="brand-mark">${ICON.logo}</span>CreatorTrack</a>
    <nav class="menu" aria-label="Main">
      <a href="#/" class="${route === 'dashboard' ? 'on' : ''}" ${route === 'dashboard' ? 'aria-current="page"' : ''}>Dashboard</a>
      <a href="#/deals" class="${route === 'deals' ? 'on' : ''}" ${route === 'deals' ? 'aria-current="page"' : ''}>Brand Deal/UGC Manager</a>
    </nav>
    <span class="top-grow" style="flex:1 1 auto"></span>
    ${isPro() ? '<span class="pill">Pro</span>' : '<a class="pill" href="#/settings"><span class="hide-sm">Free plan · </span>Upgrade</a>'}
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
  const views = { setup: viewSetup, dashboard: viewDashboard, log: viewLog, goals: viewGoals, settings: viewSettings, feedback: viewFeedback, share: viewShare, deals: viewDeals, install: viewInstall, year: viewYear, refer: viewRefer, payouts: viewPayouts };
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
// Feature requests and messages
// ---------------------------------------------------------------------------
const FEEDBACK_KINDS = [['idea', 'An idea or feature request'], ['problem', 'Something isn\'t working'], ['question', 'A question']];

function viewFeedback(params) {
  if (S.ui.feedbackSent) {
    S.ui.feedbackSent = false;
    return main(`<div class="wrap narrow page">
      <div><a class="btn" href="#/">← Back to dashboard</a></div>
      <section class="card pad" style="align-items:flex-start"><h1>Thank you!</h1><p class="sub">Your message is sent. Every idea is read, and the best ones end up in the app.</p>
      <div class="btns"><a class="btn primary" href="#/">Back to dashboard</a><a class="btn" href="#/feedback">Send another</a></div></section>
    </div>`);
  }
  const kind = FEEDBACK_KINDS.some(([k]) => k === params.get('kind')) ? params.get('kind') : 'idea';
  main(`<div class="wrap narrow page">
    <div><a class="btn" href="#/">← Back to dashboard</a></div>
    <div><h1>Help make this better</h1><p class="sub" style="margin-top:6px;font-size:15px">What would make CreatorTrack more useful for you? Big or small, I'd love to hear it.</p></div>
    <form class="card pad" data-form="feedback">
      <fieldset style="border:0;margin:0;padding:0"><legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">What is it about?</legend>
        <div class="chips">${FEEDBACK_KINDS.map(([k, t]) => `<label class="chip-radio"><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><span class="chip">${t}</span></label>`).join('')}</div>
      </fieldset>
      <div><label class="field" for="fb-msg">Your message</label>
        <textarea class="inp" id="fb-msg" name="message" rows="7" maxlength="2000" required placeholder="e.g. I'd love to see which month was my best ever." style="resize:vertical"></textarea>
        <p class="sub small" style="margin-top:6px">Up to 2,000 characters. If I have a question, I'll reply to ${esc(S.session.user.email)}.</p></div>
      <div style="display:flex;justify-content:flex-end"><button class="btn primary" type="submit">Send</button></div>
    </form>
  </div>`);
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------
function viewSetup() {
  main(`
  <div class="wrap" style="max-width: 640px">
  <form class="page" data-form="setup" style="gap: 20px">
    <div class="brand" style="margin-top: 8px"><span class="brand-mark">${ICON.logo}</span>CreatorTrack</div>
    <div>
      <h1>Let's set up your tracker</h1>
      <p class="sub" style="margin-top: 8px; font-size: 16px">Two quick steps. You can change all of this later in Settings.</p>
    </div>
    <section class="card pad">
      <div style="display:flex;align-items:center;gap:12px"><span class="num">1</span><h2>Your platform</h2></div>
      <fieldset style="border:0;margin:0;padding:0">
        <legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Platform</legend>
        <div class="chips">${PLATFORMS.map((p, i) => `<label class="chip-radio"><input type="radio" name="platform" value="${p}" data-act="platform-pick" ${i === 0 ? 'checked' : ''}><span class="chip">${platformLabel(p)}</span></label>`).join('')}</div>
      </fieldset>
      <div data-other hidden><label class="field" for="pother">Platform name</label><input class="inp" id="pother" name="other" maxlength="20" placeholder="e.g. Twitch"></div>
      <div><label class="field" for="acct">Account name</label><input class="inp" id="acct" name="account" required placeholder="@yourchannel"></div>
      <p class="sub">Each month you'll log followers, views and posts for this account. ${isPro() ? 'You can add more platforms and accounts in Settings.' : 'Free tracks 1 account. With Pro you can add more platforms and accounts.'}</p>
    </section>
    <section class="card pad">
      <div style="display:flex;align-items:center;gap:12px"><span class="num">2</span><h2>Taxes and your first goal</h2></div>
      <div class="fields">
        <div><label class="field" for="cur">Currency</label>${currencySelect('cur', 'currency', S.profile.currency)}</div>
        <div><label class="field" for="tax">Set aside for tax</label><div style="display:flex;align-items:center;gap:8px"><input class="inp" id="tax" name="tax" inputmode="decimal" value="30"><strong>%</strong></div></div>
      </div>
      <p class="sub">This part of your income is kept aside and never counts toward your goal. Use 0 to turn it off.</p>
      <div style="height:1px;background:#eef0f3"></div>
      <fieldset style="border:0;margin:0;padding:0"><legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Your goal</legend>
        <div class="chips">${[['items', 'Save for something'], ['yearly', 'Yearly income goal'], ['none', 'No goal right now']].map(([v, t], i) => `<label class="chip-radio"><input type="radio" name="goaltype" value="${v}" data-act="goal-type" ${i === 0 ? 'checked' : ''}><span class="chip">${t}</span></label>`).join('')}</div>
      </fieldset>
      <div data-goal="items" class="page" style="gap:12px;padding:0">
        <div class="fields">
          <div style="flex:2 1 260px"><label class="field" for="gname">What are you saving for?</label><input class="inp" id="gname" name="goal" required placeholder="e.g. New camera"></div>
          <div><label class="field" for="gprice">Price</label><input class="inp" id="gprice" name="price" inputmode="decimal" required placeholder="5,000"></div>
        </div>
        <p class="sub">Your after-tax income fills this goal. ${isPro() ? 'You can add more goals later.' : 'Pro lets you add more goals with pictures.'}</p>
      </div>
      <div data-goal="yearly" class="page" style="gap:12px;padding:0" hidden>
        <div class="fields"><div><label class="field" for="ytarget">How much do you want to earn this year?</label><input class="inp" id="ytarget" name="target" inputmode="decimal" placeholder="100,000"></div></div>
        <p class="sub">All your income before tax counts, January to December. Go over it and we'll show you by how much.</p>
      </div>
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
  const tax = num(d.get('tax'));
  const price = num(d.get('price'));
  if (tax == null || tax < 0 || tax > 100) return toast('Tax must be a number from 0 to 100.', true);
  const goalType = d.get('goaltype') || 'items';
  const target = num(d.get('target'));
  if (goalType === 'items' && (price == null || price < 0)) return toast('Enter the goal price as a number.', true);
  if (goalType === 'yearly' && (target == null || target <= 0)) return toast('Enter your yearly goal as a number.', true);
  const platform = d.get('platform') === 'Other' ? String(d.get('other') || '').trim() : d.get('platform');
  if (!platform) return toast('Type the name of your platform.', true);
  const uid = S.session.user.id;
  const steps = [
    () => sb.from('profiles').update({ currency: d.get('currency'), tax_rate: tax, goal_mode: goalType === 'yearly' ? 'yearly' : 'items', ...(goalType === 'yearly' ? { yearly_target: target } : {}) }).eq('id', uid),
    () => sb.from('platforms').insert({ platform, account_name: String(d.get('account')).trim() }),
    ...(goalType === 'items' ? [() => sb.from('goals').insert({ name: String(d.get('goal')).trim(), price })] : []),
  ];
  for (const s of steps) { const { error } = await s(); if (error) throw error; }
  await loadAll();
  toast('All set. Log your first month whenever you are ready.');
  go('#/');
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
const PLAT_SORTS = [['', 'Alphabetical'], ['followers', 'Followers'], ['followers-d', 'Follower growth'], ['followers-p', 'Follower growth %'], ['views', 'Views'], ['views-d', 'View growth'], ['views-p', 'View growth %'], ['posts', 'Posts'], ['posts-d', 'Post growth'], ['posts-p', 'Post growth %']];

// Growth from one month to the next: the change (d) and the percent (p).
function growth(a, b) {
  if (a == null || b == null) return null;
  const d = Number(a) - Number(b);
  return { d, p: Number(b) ? (d / Number(b)) * 100 : null };
}
const signOf = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');
const toneOf = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'sub');
const growNum = (g, fmt = int) => (g ? `<span class="${toneOf(g.d)}">${signOf(g.d)}${fmt(Math.abs(g.d))}</span>` : '<span class="sub">–</span>');
const growPct = (g) => (g && g.p != null ? `<span class="${toneOf(g.p)}">${signOf(g.p)}${Math.abs(g.p) < 10 && g.p !== 0 ? Math.abs(g.p).toFixed(1) : int(Math.abs(g.p))}%</span>` : '<span class="sub">–</span>');

// Sorts items by a key like 'views', 'views-d' (growth) or 'views-p' (growth %).
function sortBy(items, key, now, before, nameOf) {
  if (!key) return [...items].sort((x, y) => nameOf(x).localeCompare(nameOf(y), undefined, { sensitivity: 'base', numeric: true }));
  const [k, kind] = key.split('-');
  const val = (it) => {
    if (!kind) return Number(now(it, k) ?? -Infinity);
    const g = growth(now(it, k), before(it, k));
    return (kind === 'p' ? g?.p : g?.d) ?? -Infinity;
  };
  return [...items].sort((x, y) => val(y) - val(x));
}

// A full-width row: a name on the left, then labelled columns.
function rowCard(head, cells, cls = '') {
  return `<div class="card pcard ${cls}" style="--cols:${cells.length}">
    <div class="pname">${head.icon || ''}<div><p style="font-weight:${cls ? 700 : 600}">${head.name}</p>${head.sub ? `<p class="sub">${head.sub}</p>` : ''}</div></div>
    ${cells.map(([label, html]) => `<div class="pcol"><p class="lbl">${label}</p><p class="pval">${html}</p></div>`).join('')}
  </div>`;
}

function platformCells(a, b) {
  const gf = growth(a?.followers, b?.followers);
  const gv = growth(a?.views, b?.views);
  const gp = growth(a?.posts, b?.posts);
  return [
    ['Followers', a?.followers != null ? int(a.followers) : '–'], ['Growth', growNum(gf)], ['Change %', growPct(gf)],
    ['Views', a?.views != null ? int(a.views) : '–'], ['Growth', growNum(gv)], ['Change %', growPct(gv)],
    ['Posts', a?.posts != null ? int(a.posts) : '–'], ['Growth', growNum(gp)], ['Change %', growPct(gp)],
  ];
}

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
  const empty = !last;
  const stat = (label, value, note, cls = '') => `<div class="card ${cls}"><p class="lbl">${label}</p><p class="big">${value}</p><p class="sub">${note}</p></div>`;
  const chartKind = S.ui.chart || 'income';

  main(`<div class="wrap page">
  ${installBanner()}
  ${yearCard()}
  <div class="page-head">
    <div><h1>Dashboard</h1><p class="sub" style="margin-top:6px;font-size:15px">${empty ? 'No months logged yet' : `Last month logged: ${monthName(last.key)}`}</p></div>
    <div class="btns">${empty ? '' : '<a class="btn" href="#/share">Share my progress</a>'}<a class="btn primary" href="#/log?m=${nextKey}">+ Log a month</a></div>
  </div>

  ${empty ? `<section class="card pad" style="align-items:flex-start"><h2>Log your first month</h2><p class="sub">Enter last month's followers, views, posts and income. Your dashboard and goal fill in from there.</p><a class="btn primary" href="#/log?m=${nextKey}">Log ${monthName(nextKey)}</a></section>` : ''}

  <section class="section">
    <div class="section-head"><h2>Reach</h2><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
      ${S.platforms.length > 1 ? `<div style="display:flex;align-items:center;gap:8px"><label for="plat-sort" class="sub">Sort by</label><select class="inp" id="plat-sort" data-act="plat-sort" style="width:auto;padding:6px 10px">${PLAT_SORTS.map(([v, t]) => `<option value="${v}" ${v === (S.ui.platSort || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      <a href="#/settings" style="font-size:14px;font-weight:600">+ Add another platform</a></div></div>
    ${(() => {
      const T = (r) => (r ? { followers: platformTotal(r, 'followers'), views: platformTotal(r, 'views'), posts: platformTotal(r, 'posts') } : null);
      return rowCard({ name: 'Total Reach', sub: `All ${S.platforms.length} platform${S.platforms.length === 1 ? '' : 's'}` }, platformCells(T(last), T(prev)), 'combined');
    })()}
    ${sortBy(S.platforms, S.ui.platSort, (p, k) => last?.byPlatform[p.id]?.[k], (p, k) => prev?.byPlatform[p.id]?.[k], (p) => `${platformLabel(p.platform)} ${p.account_name}`)
      .map((p) => rowCard({ icon: platformIcon(p.platform), name: esc(platformLabel(p.platform)), sub: esc(p.account_name) }, platformCells(last?.byPlatform[p.id], prev?.byPlatform[p.id]))).join('')}
  </section>

  <section class="section">
    <div class="section-head"><h2>Income</h2>${empty ? '' : `<span class="sub">Last month: ${monthName(last.key)}</span>`}</div>
    ${S.streams.length ? '' : '<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px"><div><p style="font-weight:700">Add your revenue streams</p><p class="sub">Tell the app where your money comes from, like brand deals or ad revenue, so you can log your income.</p></div><a class="btn primary" href="#/settings">Open Settings</a></div>'}
    ${empty ? '' : `<div class="row-wrap">
      ${stat('Total income', money(last.total), prev ? `${change(pct(last.total, prev.total), '%') || 'Same as'} ${pct(last.total, prev.total) ? 'vs' : ''} ${shortMonth(prev.key)}` : monthName(last.key))}
      ${stat(`Set aside for tax (${Number(S.profile.tax_rate)}%)`, money(last.total - last.afterTax), 'Keep this, don\'t spend it')}
      <div class="card good"><p class="lbl" style="color:#1f5e3a">${goal && !isYearly() ? 'After tax: goes to your goal' : 'After tax'}</p><p class="big" style="color:#14532d">${money(last.afterTax)}</p><p class="sub" style="color:#1f5e3a">${goal && !isYearly() ? `Added to ${esc(goal.name)}` : 'Yours to keep'}</p></div>
    </div>
    ${perThousandRow(last, prev)}`}
    ${(() => {
      // Trailing window: the last 3 (Free) or 12 (Pro) calendar months, ending with the latest logged month.
      const trail = `Trailing ${windowN} months`;
      const from = last ? addMonths(last.key, -(windowN - 1)) : null;
      const inTrail = last ? rows.filter((r) => r.key >= from && r.key <= last.key) : [];
      const sorts = [['', 'Alphabetical'], ['month', 'Last month'], ['month-d', 'Growth'], ['month-p', 'Growth %'], ['total', trail]];
      const now = (st, k) => (k === 'total' ? sum(inTrail.map((r) => r.byStream[st.id] || 0)) : last ? last.byStream[st.id] || 0 : null);
      const before = (st) => (prev ? prev.byStream[st.id] || 0 : null);
      return `<div class="section-head" style="margin-top:6px"><p class="lbl">By revenue stream</p><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        ${S.streams.length > 1 ? `<div style="display:flex;align-items:center;gap:8px"><label for="stream-sort" class="sub">Sort by</label><select class="inp" id="stream-sort" data-act="stream-sort" style="width:auto;padding:6px 10px">${sorts.map(([v, t]) => `<option value="${v}" ${v === (S.ui.streamSort || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
        <a href="#/settings" style="font-size:14px;font-weight:600">+ Add Revenue Stream</a></div></div>
      ${sortBy(S.streams, S.ui.streamSort, now, before, (st) => st.name).map((st) => {
        const g = growth(now(st, 'month'), before(st));
        return rowCard({ name: esc(st.name) }, [
          ['Last month', last ? money(now(st, 'month')) : '–'], ['Growth', growNum(g, money)], ['Growth %', growPct(g)],
          [trail, last ? money(now(st, 'total')) : '–'],
        ]);
      }).join('')}`;
    })()}
  </section>


  <section class="section">
    <div class="section-head"><h2>${!isYearly() && pro && open.length > 1 ? 'Your goals' : 'Your goal'}</h2><a href="#/goals" style="font-size:14px;font-weight:600">Manage goals</a></div>
    ${isYearly() ? yearlyCard(rows) : `${goal ? (pro ? open : [goal]).map((g, i) => goalCard(g, false, i)).join('') : `<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px"><p class="sub">No goal right now. Saving for something? Add one any time.</p><a class="btn" href="#/goals">Add a goal</a></div>`}
    ${bought.length ? `<div><button class="btn link" type="button" data-act="toggle-achieved">${S.ui.showAchieved ? 'Hide achieved goals' : `Show achieved goals (${bought.length})`}</button></div>` : ''}
    ${S.ui.showAchieved ? bought.map(boughtCard).join('') : ''}`}
  </section>

  <section class="section">
    <div class="section-head">
      <h2>Over time</h2>
      <div style="display:flex;align-items:center;gap:8px"><label for="chart-kind" class="sub">Show</label>
        <select class="inp" id="chart-kind" data-act="chart-kind" style="width:auto;min-width:150px;padding:8px 12px">
          ${[['income', 'Income'], ['followers', 'Followers'], ['views', 'Views'], ['posts', 'Posts'], ['per-views', 'Income per 1,000 views'], ['per-followers', 'Income per 1,000 followers']].map(([v, t]) => `<option value="${v}" ${v === chartKind ? 'selected' : ''}>${t}</option>`).join('')}
        </select></div>
    </div>
    ${pro ? chartPro(rows.slice(0, 12).reverse(), chartKind) : chartLocked()}
  </section>
  <section class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
    <div><p style="font-weight:600">Have an idea to make this better?</p><p class="sub">Tell me what you'd like to see next.</p></div>
    <a class="btn" href="#/feedback">Share a feature request</a>
  </section>
  </div>`);
}

// Income for every 1,000 views or followers (all platforms together).
const perThousand = (r, k) => { const n = platformTotal(r, k); return r && n ? (r.total / n) * 1000 : null; };
const moneyCents = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: S.profile?.currency || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);

function perThousandRow(last, prev) {
  const scope = S.platforms.length > 1 ? 'All platforms combined' : '';
  const card = (k, label) => {
    const now = perThousand(last, k);
    const before = perThousand(prev, k);
    const p = now != null && before ? Math.round(((now - before) / before) * 100) : null;
    const note = now == null ? `Log ${k} for ${monthName(last.key)} to see this`
      : p != null ? `${change(p, '%') || 'Same as'} ${p ? 'vs' : ''} ${shortMonth(prev.key)}` : (scope || `Income ÷ ${k} × 1,000`);
    return `<div class="card"><p class="lbl">${label}</p><p class="big">${now != null ? moneyCents(now) : '–'}</p><p class="sub">${note}</p></div>`;
  };
  if (!isPro()) {
    return `<div class="card pro" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">${ICON.lock}<div style="flex:1 1 320px"><p style="font-weight:700">What do 1,000 views earn you?</p><p class="sub">Pro shows your earnings per 1,000 views and per 1,000 followers, every month.</p></div><a class="btn dark" href="#/settings">Get Pro · ${'$'}${proPrice()} once</a></div>`;
  }
  return `<div class="section-head" style="margin-top:6px"><p class="lbl">Earnings per 1,000${scope ? ` · ${scope.toLowerCase()}` : ''}</p></div>
    <div class="row-wrap">${card('views', 'Per 1,000 views')}${card('followers', 'Per 1,000 followers')}</div>`;
}

function yearlyCard(rows, year = thisYear(), compact = false) {
  const target = Number(S.profile.yearly_target || 0);
  const made = yearIncome(rows, year);
  const pct = target ? Math.min(100, Math.round((made / target) * 100)) : 0;
  const over = made - target;
  const note = !target ? 'Set your target on the Goals page.'
    : over >= 0 ? `Goal reached! You're <strong class="up">${money(over)}</strong> over your goal.`
    : `${Math.round((made / target) * 100)}% there · ${money(-over)} to go`;
  return `<div class="card ${over >= 0 && target ? 'good' : ''}" style="display:flex;flex-direction:column;gap:10px">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap">
      <div><p style="font-size:${compact ? 17 : 20}px;font-weight:700">${year} income goal</p><p class="sub small" style="margin-top:2px">Income before tax, January to December.</p></div>
      <p style="font-size:15px"><strong>${money(made)}</strong> <span class="sub">of ${target ? money(target) : '–'}</span></p>
    </div>
    <div class="bar"><div style="width:${pct}%"></div></div>
    <p class="sub">${note}</p>
  </div>`;
}

function goalCard(g, withActions = false, index = 0, count = 1) {
  return `<div class="card" style="display:flex;flex-wrap:wrap;gap:24px;align-items:center">
    ${goalPic(g) ? `<div class="goal-pic has-img ${withActions ? 'sm' : ''}">${goalPic(g)}</div>` : `<div class="goal-pic ${withActions ? 'sm' : ''}">${ICON.goal}${isPro() ? (withActions ? `<button class="link-btn" type="button" data-act="edit" data-id="goal:${g.id}">Add a picture</button>` : '') : '<div style="margin-top:6px">Pictures with Pro</div>'}</div>`}
    <div style="flex:1 1 300px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap">
        <p style="font-size:${withActions ? 18 : 20}px;font-weight:700">${esc(g.name)}</p>
        <p style="font-size:15px"><strong>${money(g.saved)}</strong> <span class="sub">of ${money(g.price)}</span></p>
      </div>
      <div class="bar"><div style="width:${g.pct}%"></div></div>
      <p class="sub">${g.pct >= 100 ? 'Fully funded. Mark it as achieved when you get it.' : g.saved > 0 ? `${g.pct}% there · ${money(g.price - g.saved)} to go` : index > 0 ? 'Starts filling when the goal above is reached' : `${money(g.price)} to go`}</p>
    </div>
    ${withActions ? `<div class="btns">
      ${isPro() && count > 1 ? `<button class="btn" type="button" data-act="goal-up" data-id="${g.id}" ${index === 0 ? 'disabled' : ''} aria-label="Move ${esc(g.name)} up">↑</button><button class="btn" type="button" data-act="goal-down" data-id="${g.id}" ${index === count - 1 ? 'disabled' : ''} aria-label="Move ${esc(g.name)} down">↓</button>` : ''}
      <button class="btn" type="button" data-act="edit" data-id="goal:${g.id}">Edit</button>
      <button class="btn" type="button" data-act="buy" data-id="${g.id}">Mark as achieved</button>
    </div>` : ''}
  </div>`;
}

function boughtCard(g) {
  return `<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">
    ${goalPic(g) ? `<div class="goal-pic has-img xs">${goalPic(g)}</div>` : `<span class="tick">${ICON.tick}</span>`}
    <div style="flex:1 1 260px"><p style="font-weight:700">${esc(g.name)}</p><p class="sub">Achieved ${dateName(g.bought_on)} for ${money(g.bought_price ?? g.price)}</p></div>
    <span style="font-weight:600;color:#1f7a45">Goal reached</span>
    <button class="btn" type="button" data-act="unachieve" data-id="${g.id}" title="Move it back to your open goals">Undo</button>
  </div>`;
}

// A round step for the vertical axis: 1, 2, 2.5 or 5 times a power of 10.
function niceStep(max, ticks = 4) {
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) || pow * 10;
}
// Short axis labels: 1,500 -> 1.5K, 2,000,000 -> 2M.
function shortNum(n, isMoney) {
  const a = Math.abs(n);
  const s = a >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : a >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : `${n}`;
  if (!isMoney) return s;
  const sym = currencySymbol();
  return `${sym}${s}`;
}

function chartPro(rows, kind = 'income') {
  if (!rows.length) return '<div class="card"><p class="sub">Your chart appears once you log a month.</p></div>';
  if (kind.startsWith('per-')) return chartLine(rows, kind.slice(4));
  // Each series: an id, a name and a value per month. Income stacks streams; followers, views and posts stack platforms.
  const all = kind === 'income'
    ? S.streams.map((s) => ({ id: s.id, name: s.name, get: (r) => r.byStream[s.id] || 0 }))
    : S.platforms.map((p) => ({ id: p.id, name: `${platformLabel(p.platform)} ${p.account_name}`, get: (r) => Number(r.byPlatform[p.id]?.[kind] || 0) }));
  all.forEach((x, i) => { x.color = COLORS[i % COLORS.length]; });
  const hidden = (S.ui.hidden ||= {})[kind] ||= [];
  const series = all.filter((x) => !hidden.includes(x.id));
  const totals = rows.map((r) => sum(series.map((x) => x.get(r))));
  const isMoney = kind === 'income';
  const fmt = isMoney ? money : int;
  const what = { income: 'Income', followers: 'Followers at month end', views: 'Views', posts: 'Posts published' }[kind];
  const step = niceStep(Math.max(...totals, 1));
  const top = Math.ceil(Math.max(...totals, 1) / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const H = 220;

  return `<div class="card chart" style="display:flex;flex-direction:column;gap:12px">
    <div class="legend">${all.map((x) => {
      const off = hidden.includes(x.id);
      return `<button type="button" class="legend-item ${off ? 'off' : ''}" data-act="legend-toggle" data-kind="${kind}" data-id="${x.id}" aria-pressed="${!off}" title="${off ? 'Show' : 'Hide'} ${esc(x.name)}"><i style="background:${x.color}"></i>${esc(x.name)}</button>`;
    }).join('')}${hidden.length ? `<button type="button" class="legend-item reset" data-act="legend-all" data-kind="${kind}">Show all</button>` : ''}</div>
    ${series.length ? `<div class="plot">
      <div class="yaxis" style="height:${H}px">${ticks.map((v) => `<span style="bottom:${(v / top) * H}px">${shortNum(v, isMoney)}</span>`).join('')}</div>
      <div style="flex:1 1 auto;min-width:0">
        <div class="bars" style="height:${H}px" role="img" aria-label="${what} for the last ${rows.length} months">
          ${ticks.map((v) => `<div class="gridline" style="bottom:${(v / top) * H}px"></div>`).join('')}
          ${rows.map((r, j) => `<div class="col" title="${monthName(r.key)}: ${fmt(totals[j])}">${series.map((x) => {
            const v = x.get(r);
            return v > 0 ? `<div style="height:${Math.max(2, (v / top) * H - 2)}px;background:${x.color}" title="${esc(x.name)}, ${monthName(r.key)}: ${fmt(v)}"></div>` : '';
          }).join('')}</div>`).join('')}
        </div>
        <div class="bar-labels">${rows.map((r) => `<span>${shortMonth(r.key)}</span>`).join('')}</div>
      </div>
    </div>
    <p class="sub small">${what}, last ${rows.length} month${rows.length === 1 ? '' : 's'}${hidden.length ? ', selected only' : ''}. Latest: ${fmt(totals[totals.length - 1])}. Click a name above to hide or show it.</p>`
    : '<p class="sub" style="padding:40px 0;text-align:center">Everything is hidden. Click a name above to show it again.</p>'}
  </div>`;
}

// One line: income for every 1,000 views or followers, month by month.
// A line, not bars, because these numbers don't add up across months.
function chartLine(rows, k) {
  const vals = rows.map((r) => perThousand(r, k));
  const have = vals.filter((v) => v != null);
  const what = `Income per 1,000 ${k}`;
  if (!have.length) return `<div class="card"><p class="sub">Log ${k} for a month to see ${what.toLowerCase()}.</p></div>`;
  const H = 220;
  const max = Math.max(...have);
  const step = niceStep(max || 1);
  const top = Math.ceil((max || 1) / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const sym = currencySymbol();
  const tick = (v) => (top < 10 ? `${sym}${v.toFixed(2)}` : shortNum(v, true));
  const n = rows.length;
  const x = (j) => ((j + 0.5) / n) * 100; // percent across
  const y = (v) => H - (v / top) * H; // pixels down
  // Line pieces between logged months; a missing month leaves a gap.
  const pieces = [];
  let cur = [];
  vals.forEach((v, j) => { if (v == null) { if (cur.length) pieces.push(cur); cur = []; } else cur.push([x(j), y(v)]); });
  if (cur.length) pieces.push(cur);
  const latest = [...vals].reverse().find((v) => v != null);
  const scope = S.platforms.length > 1 ? ', all platforms combined' : '';
  return `<div class="card chart" style="display:flex;flex-direction:column;gap:12px">
    <div class="legend"><span class="legend-item" style="cursor:default"><i style="background:${COLORS[0]}"></i>${what}</span></div>
    <div class="plot">
      <div class="yaxis" style="height:${H}px">${ticks.map((v) => `<span style="bottom:${(v / top) * H}px">${tick(v)}</span>`).join('')}</div>
      <div style="flex:1 1 auto;min-width:0">
        <div class="line-plot" style="height:${H}px" role="img" aria-label="${what} for the last ${n} months">
          ${ticks.map((v) => `<div class="gridline" style="bottom:${(v / top) * H}px"></div>`).join('')}
          <svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${pieces.map((pts) => `<polyline points="${pts.map(([a, b]) => `${a},${b}`).join(' ')}" fill="none" stroke="${COLORS[0]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
          ${vals.map((v, j) => (v == null ? '' : `<span class="dot" style="left:${x(j)}%;top:${y(v)}px;background:${COLORS[0]}" title="${monthName(rows[j].key)}: ${moneyCents(v)}"></span>`)).join('')}
        </div>
        <div class="bar-labels" style="gap:0">${rows.map((r) => `<span>${shortMonth(r.key)}</span>`).join('')}</div>
      </div>
    </div>
    <p class="sub small">${what}${scope}, last ${n} month${n === 1 ? '' : 's'}. Latest: ${moneyCents(latest)}. Hover a dot for the exact number.</p>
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
      <a class="btn dark" href="#/settings">Get Pro · ${'$'}${proPrice()} once</a>
    </div></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Share card: a picture of one month to post (download or share)
// ---------------------------------------------------------------------------
const SITE = 'track.tommyspijkers.com';
const SHARE_SIZES = { post: [1080, 1350, 'Post (4:5)'], story: [1080, 1920, 'Story (9:16)'] };
const SHARE_PARTS = [['followers', 'Followers'], ['views', 'Views'], ['income', 'Income'], ['goal', 'Goal']];

// Sum of one stat over all platforms, or null when none was logged.
const platformTotal = (r, k) => (r && S.platforms.some((p) => r.byPlatform[p.id]?.[k] != null) ? S.platforms.reduce((n, p) => n + Number(r.byPlatform[p.id]?.[k] || 0), 0) : null);

function shareOptions(rows) {
  const o = (S.ui.share ||= { size: 'post', show: { income: true, followers: true, views: true, goal: true }, hide: false, split: false, theme: 'classic' });
  if (!rows.some((r) => r.key === o.month)) o.month = rows[0]?.key;
  if (!isPro()) { o.split = false; o.theme = 'classic'; }
  return o;
}

function viewShare() {
  const all = monthRows();
  const rows = isPro() ? all : all.slice(0, FREE.months);
  const back = '<div><a class="btn" href="#/">← Back to dashboard</a></div>';
  if (!rows.length) {
    return main(`<div class="wrap narrow page">${back}<section class="card pad" style="align-items:flex-start"><h1>Share your progress</h1><p class="sub">Log your first month, then come back here to make a picture of it.</p><a class="btn primary" href="#/log">Log a month</a></section></div>`);
  }
  const o = shareOptions(rows);
  const pro = isPro();
  const box = (name, label, checked, extra = '') => `<label class="check" style="color:var(--ink)"><input type="checkbox" data-act="share-opt" name="${name}" ${checked ? 'checked' : ''} ${extra}> ${label}</label>`;
  main(`<div class="wrap page">
    ${back}
    <div><h1>Share your progress</h1><p class="sub" style="margin-top:6px;font-size:15px">Make a picture of your month for Instagram, TikTok or anywhere else. Or <a href="#/year" style="font-weight:600">share your whole year</a>.</p></div>
    <div class="split">
      <div class="card pad share-preview"><canvas id="share-canvas" aria-label="Preview of your share picture"></canvas></div>
      <aside class="card pad" data-form="share">
        <div><label class="field" for="share-month">Month</label>
          <select class="inp" id="share-month" name="month" data-act="share-opt">${rows.map((r) => `<option value="${r.key}" ${r.key === o.month ? 'selected' : ''}>${monthName(r.key)}</option>`).join('')}</select></div>
        <fieldset style="border:0;margin:0;padding:0"><legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Size</legend>
          <div class="chips">${Object.entries(SHARE_SIZES).map(([k, [, , t]]) => `<label class="chip-radio"><input type="radio" name="size" value="${k}" data-act="share-opt" ${k === o.size ? 'checked' : ''}><span class="chip">${t}</span></label>`).join('')}</div></fieldset>
        <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:8px"><legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Show</legend>
          ${SHARE_PARTS.map(([k, t]) => box(`show:${k}`, t, o.show[k])).join('')}</fieldset>
        ${box('split', 'Split by platform and revenue stream', o.split, pro ? '' : 'disabled')}
        ${pro ? '' : '<p class="sub small" style="margin-top:-6px">Pro can show each platform and revenue stream on its own.</p>'}
        <div style="height:1px;background:#eef0f3"></div>
        ${box('hide', 'Hide money amounts (show percentages only)', o.hide)}
        <fieldset style="border:0;margin:0;padding:0"><legend class="field" style="font-size:13px;font-weight:600;margin-bottom:8px">Style</legend>
          ${styleChips(o.theme, 'share-opt', !pro)}</fieldset>
        ${pro ? '' : '<p class="sub small" style="margin-top:-6px">Pro unlocks the Midnight, Holiday, New Year and Sunset styles.</p>'}
        <p class="sub small" id="share-note"></p>
        <div class="btns" style="flex-direction:column">
          <button class="btn primary" type="button" data-act="share-download">Download picture</button>
          <button class="btn" type="button" data-act="share-send" id="share-send" hidden>Share…</button>
        </div>
      </aside>
    </div>
  </div>`);
  drawShare();
}

function readShareOptions() {
  const box = document.querySelector('[data-form="share"]');
  if (!box) return;
  const o = S.ui.share;
  const q = (sel) => box.querySelector(sel);
  o.month = q('[name="month"]').value;
  o.size = q('[name="size"]:checked')?.value || 'post';
  for (const [k] of SHARE_PARTS) o.show[k] = q(`[name="show:${k}"]`).checked;
  o.hide = q('[name="hide"]').checked;
  o.theme = isPro() ? q('[name="theme"]:checked')?.value || 'classic' : 'classic';
  o.split = isPro() && q('[name="split"]').checked;
}

// Everything the picture needs for one month.
function shareFacts(key) {
  const rows = monthRows();
  const i = rows.findIndex((r) => r.key === key);
  const cur = rows[i];
  const prev = rows[i + 1];
  const facts = { cur, prev, stats: {}, platforms: {} };
  for (const k of ['followers', 'views']) {
    const now = platformTotal(cur, k);
    if (now != null) facts.stats[k] = { now, g: growth(now, platformTotal(prev, k)) };
    // Each platform on its own (for the split picture).
    facts.platforms[k] = S.platforms
      .map((p) => ({ name: platformLabel(p.platform), account: p.account_name, now: cur.byPlatform[p.id]?.[k], before: prev?.byPlatform[p.id]?.[k] }))
      .filter((x) => x.now != null)
      .map((x) => ({ ...x, now: Number(x.now), g: growth(x.now, x.before) }))
      .sort((a, b) => b.now - a.now);
  }
  facts.streams = S.streams
    .map((st, i) => ({ name: st.name, v: cur.byStream[st.id] || 0, color: COLORS[i % COLORS.length] }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v);
  const upTo = rows.slice(i);
  if (isYearly()) {
    const year = Number(key.slice(0, 4));
    const target = Number(S.profile.yearly_target || 0);
    const made = yearIncome(upTo, year);
    if (target) facts.goal = { title: `${year} income goal`, name: `${money(made)} of ${money(target)}`, pct: Math.min(100, Math.round((made / target) * 100)), amounts: `${money(made)} of ${money(target)}`, yearly: true };
  } else {
    const g = goalProgress(upTo).open[0];
    if (g) facts.goal = { title: 'Saving for', name: g.name, pct: g.pct, amounts: `${money(g.saved)} of ${money(g.price)}`, image: g.image_path };
  }
  return facts;
}

// Picture styles. Classic is free; the others come with Pro.
const SHARE_THEMES = {
  classic: { label: 'Classic', stops: ['#e6efff', '#f6f7f9'], ink: '#14171f', quiet: '#5d6472', accent: '#2f6fde', ok: '#1f7a45', bad: '#b3261e', card: '#ffffff', line: '#e3e6eb', track: '#eef0f3', dim: 'rgba(20,23,31,.2)', up: '#eef8f2', down: '#fdecec', bar: '#1f8a4c', onAccent: '#ffffff' },
  midnight: { label: 'Midnight', stops: ['#0c1633', '#13244f', '#1c46a0'], glow: 'rgba(242,193,78,.22)', ink: '#ffffff', quiet: 'rgba(255,255,255,.72)', accent: '#f2c14e', ok: '#6fe3a2', bad: '#ff9b91', card: 'rgba(255,255,255,.08)', line: 'rgba(255,255,255,.16)', track: 'rgba(255,255,255,.14)', dim: 'rgba(255,255,255,.38)', up: 'rgba(111,227,162,.16)', down: 'rgba(255,155,145,.16)', bar: '#f2c14e', onAccent: '#13244f' },
  holiday: { label: 'Holiday', stops: ['#0a2e22', '#12553a', '#1b6a47'], glow: 'rgba(226,72,64,.32)', deco: 'snow', ink: '#ffffff', quiet: 'rgba(255,255,255,.76)', accent: '#f4c85a', ok: '#a6efbf', bad: '#ffb3a7', card: 'rgba(255,255,255,.09)', line: 'rgba(255,255,255,.18)', track: 'rgba(255,255,255,.15)', dim: 'rgba(255,255,255,.4)', up: 'rgba(166,239,191,.16)', down: 'rgba(255,179,167,.16)', bar: '#e2483f', onAccent: '#0a2e22' },
  newyear: { label: 'New Year', stops: ['#0f0a26', '#251056', '#3b1877'], glow: 'rgba(245,196,81,.26)', deco: 'confetti', ink: '#ffffff', quiet: 'rgba(255,255,255,.74)', accent: '#f5c451', ok: '#7ff0c0', bad: '#ff9fb5', card: 'rgba(255,255,255,.08)', line: 'rgba(255,255,255,.16)', track: 'rgba(255,255,255,.14)', dim: 'rgba(255,255,255,.38)', up: 'rgba(127,240,192,.16)', down: 'rgba(255,159,181,.16)', bar: '#f5c451', onAccent: '#0f0a26' },
  sunset: { label: 'Sunset', stops: ['#ffcdbd', '#ffe1bd', '#fff4e3'], deco: 'sun', ink: '#2a1a14', quiet: '#7a5a4c', accent: '#e4572e', ok: '#1f7a45', bad: '#b3261e', card: 'rgba(255,255,255,.8)', line: 'rgba(122,90,76,.18)', track: 'rgba(42,26,20,.08)', dim: 'rgba(42,26,20,.22)', up: '#eef8f2', down: '#fdecec', bar: '#e4572e', onAccent: '#ffffff' },
};
const shareTheme = (k) => SHARE_THEMES[k] || SHARE_THEMES.classic;
const styleChips = (cur, act, locked) => `<div class="chips">${Object.entries(SHARE_THEMES).map(([k, t]) => `<label class="chip-radio"><input type="radio" name="theme" value="${k}" data-act="${act}" ${k === cur ? 'checked' : ''} ${locked && k !== 'classic' ? 'disabled' : ''}><span class="chip"><i class="swatch" style="background:linear-gradient(135deg,${t.stops.join(',')})"></i>${t.label}</span></label>`).join('')}</div>`;

// Background, glow and decorations (the same every time for the same size).
function paintBackground(c, W, H, t) {
  const bg = c.createLinearGradient(0, 0, W, H);
  t.stops.forEach((col, i) => bg.addColorStop(i / (t.stops.length - 1), col));
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  if (t.glow) {
    const g = c.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, W * 0.75);
    g.addColorStop(0, t.glow); g.addColorStop(1, t.glow.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Somewhere along the edges, clear of the text.
  const edge = () => { const r = rnd(); return r < 0.4 ? [rnd() * W, 10 + rnd() * 60] : r < 0.7 ? [10 + rnd() * 50, rnd() * H] : [W - 10 - rnd() * 50, rnd() * H]; };
  c.save();
  if (t.deco === 'snow') {
    for (let i = 0; i < 110; i++) {
      c.beginPath(); c.arc(rnd() * W, rnd() * H, 2 + rnd() * 5, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.3})`; c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const [x, y] = edge(); const r = 14 + rnd() * 16;
      c.lineWidth = 3;
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI) / 3; const ex = x + Math.cos(ang) * r; const ey = y + Math.sin(ang) * r;
        c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
        const bx = x + Math.cos(ang) * r * 0.6; const by = y + Math.sin(ang) * r * 0.6;
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(ang + s * 0.7) * r * 0.3, by + Math.sin(ang + s * 0.7) * r * 0.3); c.stroke(); }
      }
    }
  } else if (t.deco === 'confetti') {
    const cols = ['#f5c451', '#ff6fa3', '#5ee0d0', '#a78bfa', '#ffffff'];
    for (let i = 0; i < 90; i++) {
      const [x, y] = edge();
      c.save(); c.translate(x, y); c.rotate(rnd() * Math.PI);
      c.globalAlpha = 0.55 + rnd() * 0.4; c.fillStyle = cols[Math.floor(rnd() * cols.length)];
      c.fillRect(-9, -4, 10 + rnd() * 14, 6 + rnd() * 5); c.restore();
    }
    c.fillStyle = '#f5c451';
    for (let i = 0; i < 10; i++) {
      const [x, y] = edge(); const r = 8 + rnd() * 12;
      c.globalAlpha = 0.5 + rnd() * 0.4;
      c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
    }
  } else if (t.deco === 'sun') {
    const g = c.createRadialGradient(W * 0.86, H * 0.1, 0, W * 0.86, H * 0.1, W * 0.42);
    g.addColorStop(0, 'rgba(255,140,90,.55)'); g.addColorStop(0.45, 'rgba(255,170,110,.22)'); g.addColorStop(1, 'rgba(255,190,130,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  c.restore();
}

const SHARE_FONT = (w, px) => `${w} ${px}px Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const LOGO_PATH = new Path2D('M3 17l6-6 4 4 8-8M14 7h7v7');

// Largest font size (up to max) at which the text fits the width.
function fitFont(c, text, weight, max, width) {
  let px = max;
  c.font = SHARE_FONT(weight, px);
  while (px > 20 && c.measureText(text).width > width) { px -= 4; c.font = SHARE_FONT(weight, px); }
  return px;
}
function roundBox(c, x, y, w, h, r, fill, stroke) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
const pctText = (p) => `${signOf(p)}${Math.abs(p) < 10 && p !== 0 ? Math.abs(p).toFixed(1) : int(Math.abs(p))}%`;

let shareBlob = null;
async function drawShare() {
  const canvas = $('share-canvas');
  if (!canvas) return;
  const o = S.ui.share;
  const [W, H] = SHARE_SIZES[o.size];
  const f = shareFacts(o.month);
  await Promise.all(['500', '600', '700'].map((w) => document.fonts?.load(SHARE_FONT(w, 40)).catch(() => {})));
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const P = 80; const CW = W - 2 * P;
  // Stories: the apps put their own buttons over the top and bottom, so keep clear of them.
  const PT = o.size === 'story' ? 220 : P; const PB = o.size === 'story' ? 240 : P;
  const t = shareTheme(o.theme);
  const INK = t.ink; const QUIET = t.quiet; const LINE = t.line; const OK = t.ok; const BAD = t.bad; const CARD = t.card;
  paintBackground(c, W, H, t);
  c.textBaseline = 'alphabetic';

  // Header
  c.fillStyle = QUIET; c.font = SHARE_FONT(600, 30);
  c.fillText('MY MONTH IN NUMBERS', P, PT + 30);
  c.fillStyle = INK; fitFont(c, monthName(o.month), 700, 84, CW);
  c.fillText(monthName(o.month), P, PT + 130);
  const top = PT + 180;
  const bottom = H - PB - 112;

  // The blocks, stacked in the middle.
  const blocks = [];
  const tone = (n) => (n > 0 ? OK : n < 0 ? BAD : QUIET);
  const cur = f.cur; const prev = f.prev;
  const incomeG = prev ? growth(cur.total, prev.total) : null;
  const monthOnly = (r) => MONTHS[Number(r.key.slice(5, 7)) - 1];
  const pill = (y, x) => {
    c.font = SHARE_FONT(600, 32);
    const label = `${pctText(incomeG.p)} vs ${monthOnly(prev)}`;
    roundBox(c, x, y, c.measureText(label).width + 40, 50, 25, incomeG.p >= 0 ? t.up : t.down);
    c.fillStyle = tone(incomeG.p); c.fillText(label, x + 20, y + 36);
  };
  const splitPlatforms = o.split && S.platforms.length > 1;
  // Split: one card, a row per platform, with a column for followers and/or views.
  const cols = [['followers', 'Followers'], ['views', 'Views']].filter(([k]) => splitPlatforms && o.show[k] && f.platforms[k].length);
  if (cols.length) {
    const names = S.platforms.filter((p) => cols.some(([k]) => p.id in (cur.byPlatform || {}) && cur.byPlatform[p.id]?.[k] != null));
    const h = 110 + names.length * 100 + 10;
    blocks.push({ h, draw: (y) => {
      roundBox(c, P, y, CW, h, 32, CARD, LINE);
      const colW = 250; const right = P + CW - 48;
      const colX = cols.map((_, i) => right - (cols.length - 1 - i) * (colW + 20));
      c.fillStyle = QUIET; c.font = SHARE_FONT(500, 30);
      c.fillText('Platform', P + 48, y + 66);
      c.textAlign = 'right'; cols.forEach(([, label], i) => c.fillText(label, colX[i], y + 66)); c.textAlign = 'left';
      let ry = y + 110;
      for (const p of names) {
        const nameRoom = colX[0] - colW - (P + 48) - 16;
        c.fillStyle = INK; fitFont(c, platformLabel(p.platform), 700, 36, nameRoom); c.fillText(platformLabel(p.platform), P + 48, ry + 40);
        c.fillStyle = QUIET; fitFont(c, p.account_name, 500, 26, nameRoom); c.fillText(p.account_name, P + 48, ry + 76);
        c.textAlign = 'right';
        cols.forEach(([k], i) => {
          const now = cur.byPlatform[p.id]?.[k];
          if (now == null) { c.fillStyle = QUIET; c.font = SHARE_FONT(700, 38); c.fillText('–', colX[i], ry + 40); return; }
          const g = growth(now, prev?.byPlatform[p.id]?.[k]);
          c.fillStyle = INK; fitFont(c, int(now), 700, 38, colW); c.fillText(int(now), colX[i], ry + 40);
          if (g && g.d !== 0) { c.fillStyle = tone(g.d); fitFont(c, g.p != null ? `${signOf(g.d)}${int(Math.abs(g.d))} (${pctText(g.p)})` : `${signOf(g.d)}${int(Math.abs(g.d))}`, 600, 24, colW); c.fillText(g.p != null ? `${signOf(g.d)}${int(Math.abs(g.d))} (${pctText(g.p)})` : `${signOf(g.d)}${int(Math.abs(g.d))}`, colX[i], ry + 76); }
        });
        c.textAlign = 'left';
        ry += 100;
      }
    } });
  }
  const tiles = [['followers', 'Followers'], ['views', 'Views']].filter(([k]) => o.show[k] && f.stats[k] && !cols.some(([ck]) => ck === k));
  if (tiles.length) {
    blocks.push({ h: 220, draw: (y) => {
      const gap = 24; const tw = (CW - gap * (tiles.length - 1)) / tiles.length;
      tiles.forEach(([k, label], i) => {
        const x = P + i * (tw + gap); const s = f.stats[k];
        roundBox(c, x, y, tw, 220, 32, CARD, LINE);
        c.fillStyle = QUIET; c.font = SHARE_FONT(500, 32); c.fillText(label, x + 40, y + 66);
        c.fillStyle = INK; fitFont(c, int(s.now), 700, 88, tw - 80); c.fillText(int(s.now), x + 40, y + 152);
        if (s.g && s.g.d !== 0) {
          const t = s.g.p != null ? `${signOf(s.g.d)}${int(Math.abs(s.g.d))} (${pctText(s.g.p)})` : `${signOf(s.g.d)}${int(Math.abs(s.g.d))}`;
          c.fillStyle = tone(s.g.d); fitFont(c, t, 600, 30, tw - 80); c.fillText(t, x + 40, y + 194);
        }
      });
    } });
  }
  // Split: total at the top, then each revenue stream (amount, or its share when amounts are hidden).
  const splitIncome = o.split && f.streams.length > 1;
  if (o.show.income && splitIncome) {
    const headH = (o.hide ? 100 : 210) + (incomeG?.p != null ? 70 : 0);
    const h = headH + f.streams.length * 64 + 36;
    blocks.push({ h, draw: (y) => {
      roundBox(c, P, y, CW, h, 32, CARD, LINE);
      c.fillStyle = QUIET; c.font = SHARE_FONT(500, 34);
      c.fillText(o.hide ? 'My income by stream' : `Earned in ${monthOnly(cur)}`, P + 48, y + 74);
      if (!o.hide) { c.fillStyle = INK; fitFont(c, money(cur.total), 700, 120, CW - 96); c.fillText(money(cur.total), P + 48, y + 190); }
      if (incomeG?.p != null) pill(y + (o.hide ? 100 : 210), P + 48);
      let ry = y + headH + 40;
      for (const st of f.streams) {
        c.beginPath(); c.arc(P + 60, ry - 11, 10, 0, Math.PI * 2); c.fillStyle = st.color; c.fill();
        const val = o.hide ? `${Math.round((st.v / cur.total) * 100)}%` : money(st.v);
        c.font = SHARE_FONT(700, 34); const vw = c.measureText(val).width;
        c.textAlign = 'right'; c.fillStyle = INK; c.fillText(val, P + CW - 48, ry); c.textAlign = 'left';
        c.fillStyle = INK; fitFont(c, st.name, 500, 34, CW - 96 - 40 - vw - 24); c.fillText(st.name, P + 84, ry);
        ry += 64;
      }
    } });
  }
  if (o.show.income && !splitIncome && (!o.hide || incomeG?.p != null)) {
    blocks.push({ h: 320, draw: (y) => {
      roundBox(c, P, y, CW, 320, 32, CARD, LINE);
      c.fillStyle = QUIET; c.font = SHARE_FONT(500, 34);
      c.fillText(o.hide ? `Income vs ${MONTHS[Number(prev.key.slice(5, 7)) - 1]}` : `Earned in ${MONTHS[Number(cur.key.slice(5, 7)) - 1]}`, P + 48, y + 74);
      const big = o.hide ? pctText(incomeG.p) : money(cur.total);
      c.fillStyle = o.hide ? tone(incomeG.p) : INK; fitFont(c, big, 700, 150, CW - 96);
      c.fillText(big, P + 48, y + 222);
      if (!o.hide && incomeG?.p != null) pill(y + 248, P + 48);
    } });
  }
  const photo = o.show.goal && f.goal?.image ? await goalBitmap(f.goal.image) : null;
  if (o.show.goal && f.goal) {
    const g = f.goal;
    blocks.push({ h: 250, draw: (y) => {
      roundBox(c, P, y, CW, 250, 32, CARD, LINE);
      // With a photo: the photo on the left, the text beside it.
      const x = photo ? P + 32 + 186 + 32 : P + 48; const w = P + CW - 48 - x;
      if (photo) drawPhoto(c, photo, P + 32, y + 32, 186, 186, 24);
      c.fillStyle = QUIET; c.font = SHARE_FONT(500, 32); c.fillText(g.title, x, y + 66);
      const name = g.yearly ? `${g.pct}% of the way there` : g.name;
      c.fillStyle = INK; fitFont(c, name, 700, 56, w); c.fillText(name, x, y + 132);
      roundBox(c, x, y + 156, w, 26, 13, t.track);
      if (g.pct > 0) roundBox(c, x, y + 156, Math.max(26, (w * g.pct) / 100), 26, 13, t.bar);
      const line = g.yearly ? (o.hide ? '' : g.amounts) : `${g.pct}% there${o.hide ? '' : ` · ${g.amounts}`}`;
      c.fillStyle = QUIET; fitFont(c, line, 600, 30, w); c.fillText(line, x, y + 224);
    } });
  }
  if (!blocks.length) {
    c.fillStyle = QUIET; c.font = SHARE_FONT(500, 36); c.textAlign = 'center';
    c.fillText('Pick something to show', W / 2, (top + bottom) / 2); c.textAlign = 'left';
  }
  const room = bottom - top;
  const used = sum(blocks.map((b) => b.h));
  const gap = blocks.length > 1 ? Math.min(48, Math.max(24, (room - used - 80) / (blocks.length - 1))) : 0;
  const total = used + gap * (blocks.length - 1);
  // Too tall (many platforms or streams)? Shrink the whole stack to fit.
  const sc = Math.min(1, room / (total || 1));
  c.save();
  c.translate(W / 2, top + Math.max(0, (room - total * sc) / 2));
  c.scale(sc, sc);
  c.translate(-W / 2, 0);
  let y = 0;
  for (const b of blocks) { b.draw(y); y += b.h + gap; }
  c.restore();

  shareFooter(c, P, H - PB - 64, t);

  // Notes under the options, and a file ready for sharing.
  const notes = [];
  if (o.split && S.platforms.length < 2 && f.streams.length < 2) notes.push('Splitting shows up once you track more than one platform or revenue stream.');
  if (o.show.income && !splitIncome && o.hide && incomeG?.p == null) notes.push('Income growth needs the month before to be logged.');
  if ((o.show.followers || o.show.views) && !tiles.length && !cols.length) notes.push('No followers or views logged for this month.');
  if (o.show.goal && !f.goal) notes.push(isYearly() ? 'Set a yearly goal to show it.' : 'No open goal to show.');
  const note = $('share-note'); if (note) note.textContent = notes.join(' ');
  await readyToShare(canvas, `my-${o.month}-numbers.png`, `My ${monthName(o.month)} numbers, tracked with CreatorTrack: https://${SITE}`);
}

// The app name and address at the bottom of a picture.
function shareFooter(c, P, fy, t = SHARE_THEMES.classic) {
  roundBox(c, P, fy, 64, 64, 18, '#2f6fde');
  c.save(); c.translate(P + 8, fy + 8); c.scale(2, 2);
  c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(LOGO_PATH);
  c.restore();
  c.fillStyle = t.ink; c.font = SHARE_FONT(700, 32); c.fillText('CreatorTrack', P + 88, fy + 28);
  c.fillStyle = t.quiet; c.font = SHARE_FONT(500, 28); c.fillText(SITE, P + 88, fy + 64);
}

// Keeps the finished picture ready for the Download and Share buttons.
let shareMeta = { name: 'my-numbers.png', text: '' };
async function readyToShare(canvas, name, text) {
  shareBlob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  shareMeta = { name, text };
  const file = shareFile();
  const send = $('share-send');
  if (send) send.hidden = !(file && navigator.canShare?.({ files: [file] }));
}

function shareFile() {
  return shareBlob ? new File([shareBlob], shareMeta.name, { type: 'image/png' }) : null;
}

function downloadShare() {
  const file = shareFile();
  if (!file) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function sendShare() {
  const file = shareFile();
  if (!file) return;
  try {
    await navigator.share({ files: [file], text: shareMeta.text });
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Sharing didn\'t work here. Use Download picture instead.', true);
  }
}

// ---------------------------------------------------------------------------
// Year in review (Pro): the whole year on one page, plus a picture to share
// ---------------------------------------------------------------------------
const loggedYears = () => [...new Set(S.months.map((m) => Number(m.month.slice(0, 4))))].sort((a, b) => b - a);
// In January the year to look back on is last year; otherwise this year.
const reviewYear = () => { const ys = loggedYears(); const want = new Date().getMonth() === 0 ? thisYear() - 1 : thisYear(); return ys.includes(want) ? want : ys[0]; };

function yearFacts(year) {
  const all = monthRows(); // newest first
  const rows = all.filter((r) => r.key.startsWith(`${year}-`)).reverse(); // January first
  const before = all.filter((r) => r.key.startsWith(`${year - 1}-`));
  const total = sum(rows.map((r) => r.total));
  // Compare like with like: only the calendar months logged in both years (at least 3).
  const same = rows.filter((r) => before.some((b) => b.key.slice(5) === r.key.slice(5)));
  const prevSame = before.filter((b) => same.some((r) => r.key.slice(5) === b.key.slice(5)));
  const prevTotal = same.length >= 3 ? sum(prevSame.map((r) => r.total)) : null;
  const sameTotal = sum(same.map((r) => r.total));
  const best = rows.reduce((b, r) => (!b || r.total > b.total ? r : b), null);
  const streams = S.streams
    .map((st, i) => ({ name: st.name, v: sum(rows.map((r) => r.byStream[st.id] || 0)), color: COLORS[i % COLORS.length] }))
    .filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const platforms = S.platforms.map((p) => {
    const has = (r, k) => r.byPlatform[p.id]?.[k] != null;
    const withF = rows.filter((r) => has(r, 'followers'));
    // Start: the last count before this year, or else the first one in it.
    const base = all.find((r) => r.key < `${year}-01` && has(r, 'followers'));
    const startF = base ? Number(base.byPlatform[p.id].followers) : withF.length ? Number(withF[0].byPlatform[p.id].followers) : null;
    const endF = withF.length ? Number(withF[withF.length - 1].byPlatform[p.id].followers) : null;
    return {
      p, startF, endF, gained: startF != null && endF != null ? endF - startF : null,
      views: rows.some((r) => has(r, 'views')) ? sum(rows.map((r) => r.byPlatform[p.id]?.views || 0)) : null,
      posts: rows.some((r) => has(r, 'posts')) ? sum(rows.map((r) => r.byPlatform[p.id]?.posts || 0)) : null,
    };
  });
  const tot = (k) => (platforms.some((x) => x[k] != null) ? sum(platforms.map((x) => x[k] || 0)) : null);
  const achieved = S.goals.filter((g) => g.bought_on?.startsWith(`${year}-`)).sort((a, b) => (a.bought_on < b.bought_on ? -1 : 1));
  const target = Number(S.profile.yearly_target || 0);
  const paidDeals = S.deals.filter((d) => d.paid_on?.startsWith(`${year}-`));
  return {
    year, rows, total, afterTax: sum(rows.map((r) => r.afterTax)), prevTotal, change: prevTotal ? Math.round(((sameTotal - prevTotal) / prevTotal) * 100) : null, sameMonths: same.length,
    best, streams, platforms, followers: tot('endF'), gained: tot('gained'), views: tot('views'), posts: tot('posts'),
    achieved, yearly: isYearly() && target ? { target, pct: Math.round((total / target) * 100) } : null,
    deals: paidDeals.length ? { n: paidDeals.length, v: sum(paidDeals.map((d) => d.amount)) } : null,
  };
}

const YEAR_PARTS = [['reach', 'Reach'], ['income', 'Income'], ['best', 'Best month'], ['streams', 'Income streams'], ['goals', 'Goals']];

function viewYear(params) {
  const back = '<div><a class="btn" href="#/">← Back to dashboard</a></div>';
  if (!isPro()) {
    return main(`<div class="wrap narrow page">${back}
      <div><h1>Your year in review</h1><p class="sub" style="margin-top:6px;font-size:15px">Your whole year on one page: total income, your best month, your growth, the goals you reached, and a carousel to post.</p></div>
      <div class="card pro" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">${ICON.lock}<div style="flex:1 1 320px"><p style="font-weight:700">Year in review is part of Pro</p><p class="sub">Pro keeps all your history, so it can add up your whole year.</p></div><a class="btn dark" href="#/settings">Get Pro · ${'$'}${proPrice()} once</a></div>
    </div>`);
  }
  const years = loggedYears();
  if (!years.length) return main(`<div class="wrap narrow page">${back}<section class="card pad" style="align-items:flex-start"><h1>Your year in review</h1><p class="sub">Log a month first. Your year fills in from there.</p><a class="btn primary" href="#/log">Log a month</a></section></div>`);
  const o = (S.ui.year ||= { size: 'post', hide: false });
  o.theme ||= 'midnight';
  o.parts ||= Object.fromEntries(YEAR_PARTS.map(([k]) => [k, true]));
  if (o.split == null) o.split = S.platforms.length > 1;
  const asked = Number(params?.get('y'));
  o.year = years.includes(asked) ? asked : years.includes(o.year) ? o.year : reviewYear();
  const f = yearFacts(o.year);
  const stat = (label, value, note, cls = '') => `<div class="card ${cls}"><p class="lbl">${label}</p><p class="big">${value}</p><p class="sub">${note}</p></div>`;
  const box = (name, label, checked) => `<label class="check" style="color:var(--ink)"><input type="checkbox" data-act="year-opt" name="${name}" ${checked ? 'checked' : ''}> ${label}</label>`;
  const months = f.rows.length;
  main(`<div class="wrap page">
    ${back}
    <div class="page-head">
      <div><h1>Your ${o.year} in review</h1><p class="sub" style="margin-top:6px;font-size:15px">${months} month${months === 1 ? '' : 's'} logged${months < 12 ? ` (${monthName(f.rows[0].key).split(' ')[0]} to ${monthName(f.rows[months - 1].key).split(' ')[0]})` : ''}.</p></div>
      ${years.length > 1 ? `<div style="min-width:160px"><label class="field" for="year-pick">Year</label><select class="inp" id="year-pick" data-act="year-pick">${years.map((y) => `<option ${y === o.year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>` : ''}
    </div>

    <div class="row-wrap">
      ${stat('Total income', money(f.total), f.change != null ? `${change(f.change, '%') || 'Same as'} ${f.change ? 'vs' : ''} ${f.sameMonths < 12 ? 'the same months of ' : ''}${o.year - 1}` : 'Before tax')}
      ${stat('After tax', money(f.afterTax), `${money(f.total - f.afterTax)} set aside for tax`, 'good')}
      ${f.best ? stat('Best month', monthName(f.best.key).split(' ')[0], money(f.best.total)) : ''}
      ${f.deals ? stat('Brand deals paid', money(f.deals.v), `${f.deals.n} deal${f.deals.n === 1 ? '' : 's'}`) : ''}
    </div>

    ${f.streams.length ? `<section class="section"><h2>Where your income came from</h2><div class="card" style="padding:6px 18px">${f.streams.map((x) => `<div class="muted-row"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${x.color};margin-right:8px"></i>${esc(x.name)}</span><span><strong>${money(x.v)}</strong> <span class="sub">· ${Math.round((x.v / f.total) * 100)}%</span></span></div>`).join('')}</div></section>` : ''}

    <section class="section"><h2>Reach</h2>
      ${rowCard({ name: 'Total Reach', sub: `All ${S.platforms.length} platform${S.platforms.length === 1 ? '' : 's'}` }, yearCells(f), 'combined')}
      ${S.platforms.length > 1 ? f.platforms.map((x) => rowCard({ icon: platformIcon(x.p.platform), name: esc(platformLabel(x.p.platform)), sub: esc(x.p.account_name) }, yearCells(x))).join('') : ''}
    </section>

    ${f.yearly || f.achieved.length ? `<section class="section"><h2>Goals</h2>
      ${f.yearly ? yearlyCard(monthRows(), o.year, true) : ''}
      ${f.achieved.map(boughtCard).join('')}
    </section>` : ''}

    <section class="section"><h2>Share your year as a carousel</h2>
      <p class="sub" style="margin-top:-4px">Swipeable slides for an Instagram or TikTok carousel. Scroll sideways to see them all.</p>
      <div class="card pad" style="gap:16px">
        <div class="carousel" id="year-slides" aria-label="Your year in review slides"></div>
        <div data-form="year" class="year-opts">
          <div><p class="field">Size</p><div class="chips">${Object.entries(SHARE_SIZES).map(([k, [, , t]]) => `<label class="chip-radio"><input type="radio" name="size" value="${k}" data-act="year-opt" ${k === o.size ? 'checked' : ''}><span class="chip">${t}</span></label>`).join('')}</div></div>
          <div><p class="field">Style</p>${styleChips(o.theme, 'year-opt', false)}</div>
          <div><p class="field">Slides</p><div style="display:flex;flex-wrap:wrap;gap:8px 20px">${YEAR_PARTS.map(([k, label]) => box(`part:${k}`, label, o.parts[k])).join('')}</div></div>
          ${box('split', 'Add a slide with reach per platform', o.split)}
          ${box('hide', 'Hide money amounts (show percentages only)', o.hide)}
        </div>
        <div class="btns">
          <button class="btn primary" type="button" data-act="year-download">Download all slides</button>
          <button class="btn" type="button" data-act="year-send" id="year-send" hidden>Share all slides…</button>
        </div>
        <p class="sub small">On your phone: tap <strong>Share all slides</strong>, then <strong>Save Images</strong>. In Instagram or TikTok, start a new post and pick them in order.</p>
      </div>
    </section>
  </div>`);
  drawYearSlides();
}

function yearCells(x) {
  const g = x.gained;
  return [
    ['Followers now', x.endF ?? x.followers ?? null], ['Gained this year', g],
    ['Views', x.views], ['Posts', x.posts],
  ].map(([label, v], i) => [label, v == null ? '–' : i === 1 ? `<span class="${toneOf(v)}">${signOf(v)}${int(Math.abs(v))}</span>` : int(v)]);
}

// The carousel: one picture per slide (Midnight style unless another is picked).
let yearFiles = [];
let yearDrawing = 0;
async function drawYearSlides() {
  const holder = $('year-slides');
  if (!holder || !S.ui.year) return;
  const run = ++yearDrawing;
  const o = S.ui.year;
  const f = yearFacts(o.year);
  const [W, H] = SHARE_SIZES[o.size];
  await Promise.all(['500', '600', '700'].map((w) => document.fonts?.load(SHARE_FONT(w, 40)).catch(() => {})));
  const P = 90; const CW = W - 2 * P;
  const PT = o.size === 'story' ? 230 : 100; const PB = o.size === 'story' ? 250 : 100;
  const t = shareTheme(o.theme);
  const WHITE = t.ink; const SOFT = t.quiet; const GOLD = t.accent; const UP = t.ok; const DOWN = t.bad;
  const tone = (n) => (n > 0 ? UP : n < 0 ? DOWN : SOFT);
  const signed = (n, txt) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${txt}`;
  const mid = (PT + H - PB) / 2;
  const prevYear = o.year - 1;
  const bestName = f.best ? MONTHS[Number(f.best.key.slice(5, 7)) - 1] : '';
  const goalPhotos = await Promise.all(f.achieved.slice(0, 4).map((g) => goalBitmap(g.image_path)));

  // Each slide: a function that draws its content.
  const slides = [];
  slides.push((c) => {
    c.fillStyle = GOLD; c.font = SHARE_FONT(700, 34); c.fillText('MY YEAR IN REVIEW', P, mid - 230);
    c.fillStyle = WHITE; fitFont(c, String(o.year), 700, 330, CW); c.fillText(String(o.year), P - 8, mid + 80);
    c.fillStyle = SOFT; c.font = SHARE_FONT(500, 40); c.fillText('Growth · Income · Goals', P, mid + 170);
  });
  const reach = [[f.gained, 'new followers', true], [f.views, 'views'], [f.posts, 'posts']].filter(([v]) => v != null);
  if (o.parts.reach && reach.length) {
    slides.push((c) => {
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText(`My reach in ${o.year}`, P, mid - reach.length * 120 + 20);
      let y = mid - reach.length * 120 + 180;
      for (const [v, label, isSigned] of reach) {
        const txt = isSigned ? signed(v, shortNum(Math.abs(v))) : shortNum(v);
        c.fillStyle = isSigned ? tone(v) : WHITE; c.font = SHARE_FONT(700, 130); c.fillText(txt, P - 4, y);
        const tw = c.measureText(txt).width;
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText(label, P + tw + 24, y);
        y += 240;
      }
    });
  }
  // Reach per platform: one row each, biggest first.
  const plats = f.platforms.filter((x) => x.endF != null || x.views != null).sort((a, b) => (b.endF || 0) - (a.endF || 0)).slice(0, 5);
  if (o.parts.reach && o.split && plats.length > 1) {
    slides.push((c) => {
      const rowH = plats.length > 3 ? 250 : 300; const boxH = rowH - 30;
      let y = mid - (plats.length * rowH) / 2 + 60;
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText('Reach per platform', P, y - 50);
      for (const x of plats) {
        roundBox(c, P, y, CW, boxH, 32, t.card);
        c.fillStyle = WHITE; fitFont(c, platformLabel(x.p.platform), 700, 52, CW * 0.5); c.fillText(platformLabel(x.p.platform), P + 40, y + 70);
        const nw = c.measureText(platformLabel(x.p.platform)).width;
        c.fillStyle = SOFT; fitFont(c, x.p.account_name, 500, 30, CW - nw - 120); c.fillText(x.p.account_name, P + 40 + nw + 20, y + 70);
        const cols = [];
        if (x.endF != null) cols.push([shortNum(x.endF), x.gained ? `${signed(x.gained, shortNum(Math.abs(x.gained)))} followers` : 'followers', x.gained]);
        if (x.views != null) cols.push([shortNum(x.views), 'views']);
        if (x.posts != null) cols.push([int(x.posts), 'posts']);
        const cw = (CW - 80) / cols.length;
        cols.forEach(([v, label, g], j) => {
          const cx = P + 40 + j * cw;
          c.fillStyle = WHITE; fitFont(c, v, 700, boxH > 250 ? 84 : 68, cw - 20); c.fillText(v, cx, y + boxH - 66);
          c.fillStyle = g ? tone(g) : SOFT; fitFont(c, label, 600, 30, cw - 20); c.fillText(label, cx, y + boxH - 24);
        });
        y += rowH;
      }
    });
  }
  if (o.parts.income && f.rows.length && (!o.hide || f.change != null)) {
    slides.push((c) => {
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40);
      c.fillText(o.hide ? `My income vs ${prevYear}` : `I earned in ${o.year}`, P, mid - 150);
      const big = o.hide ? signed(f.change, `${int(Math.abs(f.change))}%`) : money(f.total);
      c.fillStyle = o.hide ? tone(f.change) : WHITE; fitFont(c, big, 700, 200, CW); c.fillText(big, P - 4, mid + 40);
      let y = mid + 130;
      if (!o.hide && f.change != null) {
        c.font = SHARE_FONT(700, 38);
        const pill = `${signed(f.change, `${int(Math.abs(f.change))}%`)} vs ${prevYear}`;
        roundBox(c, P, y - 46, c.measureText(pill).width + 48, 64, 32, t.track);
        c.fillStyle = tone(f.change); c.fillText(pill, P + 24, y); y += 90;
      }
      if (!o.hide) { c.fillStyle = SOFT; c.font = SHARE_FONT(500, 36); c.fillText(`${money(f.afterTax)} after tax`, P, y); }
    });
  }
  if (o.parts.best && f.best) {
    slides.push((c) => {
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText('My best month', P, mid - 330);
      c.fillStyle = GOLD; fitFont(c, bestName, 700, 170, CW); c.fillText(bestName, P - 4, mid - 170);
      if (!o.hide) { c.fillStyle = WHITE; c.font = SHARE_FONT(600, 44); c.fillText(money(f.best.total), P, mid - 95); }
      // 12 bars, January to December; the best month in gold.
      const totals = Array.from({ length: 12 }, (_, i) => f.rows.find((r) => Number(r.key.slice(5, 7)) === i + 1)?.total ?? null);
      const max = Math.max(...totals.filter((v) => v != null), 1);
      const chartH = 300; const base = mid + 270; const gap = 14; const bw = (CW - gap * 11) / 12;
      totals.forEach((v, i) => {
        const x = P + i * (bw + gap);
        const h = v == null ? 8 : Math.max(12, (v / max) * chartH);
        roundBox(c, x, base - h, bw, h, Math.min(12, bw / 2), v == null ? t.track : i === Number(f.best.key.slice(5, 7)) - 1 ? GOLD : t.dim);
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 26); c.textAlign = 'center'; c.fillText(MONTHS[i][0], x + bw / 2, base + 44); c.textAlign = 'left';
      });
    });
  }
  const streams = f.streams.slice(0, 5);
  if (o.parts.streams && streams.length > 1) {
    slides.push((c) => {
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText('Where it came from', P, mid - 60 - streams.length * 70);
      let y = mid - streams.length * 70 + 40;
      for (const st of streams) {
        const share = st.v / f.total;
        const val = o.hide ? `${Math.round(share * 100)}%` : money(st.v);
        c.font = SHARE_FONT(700, 40); const vw = c.measureText(val).width;
        c.fillStyle = WHITE; c.textAlign = 'right'; c.fillText(val, P + CW, y); c.textAlign = 'left';
        fitFont(c, st.name, 600, 40, CW - vw - 30); c.fillText(st.name, P, y);
        roundBox(c, P, y + 22, CW, 18, 9, t.track);
        roundBox(c, P, y + 22, Math.max(18, CW * share), 18, 9, st.color);
        y += 140;
      }
    });
  }
  if (o.parts.goals && (f.yearly || f.achieved.length)) {
    slides.push((c) => {
      if (f.yearly) {
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText(`My ${o.year} income goal`, P, mid - 170);
        const pct = `${f.yearly.pct}%`;
        c.fillStyle = f.yearly.pct >= 100 ? GOLD : WHITE; fitFont(c, pct, 700, 220, CW); c.fillText(pct, P - 6, mid + 40);
        roundBox(c, P, mid + 90, CW, 30, 15, t.track);
        roundBox(c, P, mid + 90, Math.max(30, (CW * Math.min(100, f.yearly.pct)) / 100), 30, 15, GOLD);
        c.fillStyle = SOFT; c.font = SHARE_FONT(500, 38); c.fillText(f.yearly.pct >= 100 ? 'Goal reached!' : 'of the way there', P, mid + 190);
      } else if (f.achieved.length === 1 && goalPhotos[0]) {
        // One goal with a photo: show it big.
        const g = f.achieved[0]; const ph = Math.min(CW * 0.75, H - PT - PB - 380);
        const top = mid - (ph + 220) / 2;
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText('Goal reached', P, top);
        drawPhoto(c, goalPhotos[0], P, top + 40, CW, ph, 36);
        const ny = top + 40 + ph + 110;
        c.beginPath(); c.arc(P + 30, ny - 22, 30, 0, Math.PI * 2); c.fillStyle = GOLD; c.fill();
        c.strokeStyle = t.onAccent; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(P + 16, ny - 22); c.lineTo(P + 26, ny - 11); c.lineTo(P + 45, ny - 34); c.stroke();
        c.fillStyle = WHITE; fitFont(c, g.name, 700, 72, CW - 90); c.fillText(g.name, P + 86, ny);
      } else if (goalPhotos.some(Boolean)) {
        // Several goals, some with photos: a grid of tiles, two across.
        const list = f.achieved.slice(0, 4);
        const gap = 30; const tw = (CW - gap) / 2; const ph = tw * 0.8; const rowH = ph + 100;
        const rows = Math.ceil(list.length / 2);
        const top = mid - (rows * rowH + 70) / 2;
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText(`${f.achieved.length} goals reached`, P, top);
        list.forEach((g, i) => {
          const x = P + (i % 2) * (tw + gap); const y = top + 50 + Math.floor(i / 2) * rowH;
          if (goalPhotos[i]) drawPhoto(c, goalPhotos[i], x, y, tw, ph, 28);
          else {
            roundBox(c, x, y, tw, ph, 28, t.track);
            c.beginPath(); c.arc(x + tw / 2, y + ph / 2, 46, 0, Math.PI * 2); c.fillStyle = GOLD; c.fill();
            c.strokeStyle = t.onAccent; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
            c.beginPath(); c.moveTo(x + tw / 2 - 22, y + ph / 2); c.lineTo(x + tw / 2 - 6, y + ph / 2 + 17); c.lineTo(x + tw / 2 + 24, y + ph / 2 - 18); c.stroke();
          }
          c.fillStyle = WHITE; fitFont(c, g.name, 700, 44, tw); c.fillText(g.name, x, y + ph + 60);
        });
      } else {
        const list = f.achieved.slice(0, 4);
        c.fillStyle = SOFT; c.font = SHARE_FONT(600, 40); c.fillText(f.achieved.length === 1 ? 'Goal reached' : `${f.achieved.length} goals reached`, P, mid - list.length * 70 - 40);
        let y = mid - list.length * 70 + 80;
        list.forEach((g, i) => {
          const ph = goalPhotos[i];
          if (ph) {
            drawPhoto(c, ph, P, y - 78, 110, 110, 22);
          } else {
            c.beginPath(); c.arc(P + 30, y - 22, 30, 0, Math.PI * 2); c.fillStyle = GOLD; c.fill();
            c.strokeStyle = t.onAccent; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
            c.beginPath(); c.moveTo(P + 16, y - 22); c.lineTo(P + 26, y - 11); c.lineTo(P + 45, y - 34); c.stroke();
          }
          const tx = P + 86;
          c.fillStyle = WHITE; fitFont(c, g.name, 700, 64, P + CW - tx); c.fillText(g.name, tx, y);
          y += 150;
        });
      }
    });
  }
  slides.push((c) => {
    c.fillStyle = WHITE; fitFont(c, `On to ${o.year + 1}`, 700, 150, CW); c.fillText(`On to ${o.year + 1}`, P - 4, mid - 20);
    c.fillStyle = GOLD; c.font = SHARE_FONT(700, 150); c.fillText('→', P, mid + 150);
    { c.fillStyle = SOFT; c.font = SHARE_FONT(500, 36); c.fillText('Tracked with CreatorTrack', P, mid + 260); c.fillStyle = WHITE; c.font = SHARE_FONT(600, 36); c.fillText(SITE, P, mid + 310); }
  });

  // Draw every slide with the same background, page number and corner logo.
  const canvases = slides.map((draw, i) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    paintBackground(c, W, H, t);
    c.fillStyle = SOFT; c.font = SHARE_FONT(600, 28); c.textAlign = 'right'; c.fillText(`${i + 1} / ${slides.length}`, W - P, PT - 30); c.textAlign = 'left';
    if (i < slides.length - 1) { // the last slide names the app itself
      roundBox(c, P, H - PB + 6, 52, 52, 15, '#2f6fde');
      c.save(); c.translate(P + 6, H - PB + 12); c.scale(1.67, 1.67); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(LOGO_PATH); c.restore();
      c.fillStyle = SOFT; c.font = SHARE_FONT(600, 26); c.fillText('CreatorTrack', P + 68, H - PB + 42);
    }
    if (i === 0) { c.fillStyle = WHITE; c.font = SHARE_FONT(700, 32); c.textAlign = 'right'; c.fillText('Swipe →', W - P, H - PB + 42); c.textAlign = 'left'; }
    draw(c);
    return cv;
  });
  if (run !== yearDrawing) return; // a newer draw started
  holder.replaceChildren(...canvases.map((cv, i) => { cv.setAttribute('aria-label', `Slide ${i + 1} of ${canvases.length}`); return cv; }));
  const blobs = await Promise.all(canvases.map((cv) => new Promise((res) => cv.toBlob(res, 'image/png'))));
  if (run !== yearDrawing) return;
  yearFiles = blobs.map((b, i) => new File([b], `my-${o.year}-in-review-${i + 1}.png`, { type: 'image/png' }));
  const send = $('year-send');
  if (send) send.hidden = !navigator.canShare?.({ files: yearFiles });
}

async function downloadYear() {
  for (const file of yearFiles) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    await new Promise((r) => setTimeout(r, 350)); // browsers drop downloads fired all at once
  }
}

async function sendYear() {
  try {
    await navigator.share({ files: yearFiles, text: `My ${S.ui.year.year} in review, tracked with CreatorTrack: https://${SITE}` });
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Sharing didn\'t work here. Use Download all slides instead.', true);
  }
}

// ---------------------------------------------------------------------------
// Affiliates: everyone can share a link and earn $10 per Pro sale
// ---------------------------------------------------------------------------
const REF_KEY = 'gig-ref';
const REF_DAYS = 30;
function rememberReferral() {
  const q = new URLSearchParams(location.search);
  const code = (q.get('ref') || '').trim().toLowerCase();
  if (!/^[a-z0-9]{6,12}$/.test(code)) return;
  localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));
  q.delete('ref');
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
}
async function claimReferral() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(REF_KEY) || 'null'); } catch { /* ignore */ }
  if (!r) return;
  localStorage.removeItem(REF_KEY);
  if (Date.now() - r.at > REF_DAYS * 864e5) return;
  await sb.rpc('claim_referral', { p_code: r.code }); // the database decides if it counts
}
// Commissions are always in US dollars, whatever currency someone tracks in.
const usd = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n) || 0);
const refLink = () => `https://${SITE}/?ref=${S.aff.code}`;

const COUNTRIES = ['US', 'CA', 'GB', 'AU', 'NZ', 'IE', 'NL', 'BE', 'DE', 'FR', 'ES', 'IT', 'PT', 'AT', 'CH', 'SE', 'NO', 'DK', 'FI', 'PL', 'CZ', 'GR', 'RO', 'HU', 'MX', 'BR', 'AR', 'CL', 'CO', 'PE', 'ZA', 'NG', 'KE', 'EG', 'MA', 'AE', 'SA', 'IL', 'TR', 'IN', 'PK', 'BD', 'PH', 'ID', 'MY', 'SG', 'TH', 'VN', 'JP', 'KR', 'HK', 'TW', 'CN'];
const countryName = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c; } };
function countrySelect(cur) {
  const list = [...COUNTRIES.slice(0, 1), ...COUNTRIES.slice(1).sort((a, b) => countryName(a).localeCompare(countryName(b)))];
  if (cur && !list.includes(cur)) list.push(cur);
  return `<select class="inp" id="ac" name="country" required><option value="">Choose…</option>${list.map((c) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(countryName(c))}</option>`).join('')}</select>`;
}

function payoutFields(a) {
  return `<div class="fields">
      <div style="flex:2 1 240px"><label class="field" for="an">Full legal name</label><input class="inp" id="an" name="name" required minlength="2" maxlength="100" autocomplete="name" value="${esc(a?.payout_name || '')}"></div>
      <div style="flex:2 1 240px"><label class="field" for="ae">PayPal email</label><input class="inp" id="ae" name="email" type="email" required autocomplete="email" value="${esc(a?.payout_email || '')}"></div>
      <div style="flex:1 1 180px"><label class="field" for="ac">Country you live in</label>${countrySelect(a?.country)}</div>
    </div>`;
}

function viewRefer() {
  const back = '<div><a class="btn" href="#/settings">← Back to settings</a></div>';
  const a = S.aff;
  const how = `<ol class="how">
      <li><strong>Share your link</strong> in your bio, a post, or with a friend.</li>
      <li><strong>They create a free account</strong> through it.</li>
      <li><strong>When they buy Pro</strong>, they pay <strong>$${PRO_PRICE_REFERRED}</strong> instead of $${PRO_PRICE}, and you earn <strong>$10</strong>.</li>
    </ol>
    <p class="sub">Paid by PayPal once a month, for sales that are at least 30 days old (after the refund window). A refunded sale doesn't count.</p>`;
  if (!a) {
    return main(`<div class="wrap narrow page" style="gap:24px">${back}
      <div><h1>Earn $10 for every Pro sale</h1><p class="sub" style="margin-top:6px;font-size:15px">Anyone can join. It's free, and you don't need Pro yourself.</p></div>
      <section class="card pad">${how}</section>
      <form class="card pad" data-form="affiliate">
        <h2>Where should we send your money?</h2>
        ${payoutFields(null)}
        <p class="sub small">We use your name and country for tax records. US affiliates who earn $2,000 or more in a year will be asked for a W-9 before we pay more; outside the US we may ask for a W-8BEN.</p>
        <label class="check"><input type="checkbox" name="agree" required> I agree to the <a href="terms.html#affiliates" target="_blank" rel="noopener">affiliate terms</a>, and I'll say I earn from my link when I share it.</label>
        <div><button class="btn primary" type="submit">Get my link</button></div>
      </form>
    </div>`);
  }
  const stat = (label, value, note = '', cls = '') => `<div class="card ${cls}"><p class="lbl">${label}</p><p class="big">${value}</p>${note ? `<p class="sub">${note}</p>` : ''}</div>`;
  main(`<div class="wrap narrow page" style="gap:24px">${back}
    <div><h1>Your referral link</h1><p class="sub" style="margin-top:6px;font-size:15px">Earn $10 every time someone you invite buys Pro. They get $${PRO_PRICE - PRO_PRICE_REFERRED} off too.</p></div>
    <section class="card pad">
      <div class="ref-link"><input class="inp" id="ref-link" readonly value="${esc(refLink())}" aria-label="Your referral link"><button class="btn primary" type="button" data-act="ref-copy">Copy</button>${navigator.share ? '<button class="btn" type="button" data-act="ref-share">Share…</button>' : ''}</div>
      <p class="sub small">When you post it, add something like "#affiliate" or "I earn from this link". The law requires it, and people trust it more.</p>
    </section>
    <div class="row-wrap">
      ${stat('Sign-ups', int(a.signups), 'Accounts made through your link')}
      ${stat('Pro sales', int(a.sales))}
      ${stat('Ready to pay', usd(a.ready), 'Sent with the next monthly payout')}
      ${stat('Waiting', usd(a.waiting), 'Sales from the last 30 days')}
      ${stat('Paid so far', usd(a.paid), '', 'good')}
    </div>
    <section class="card pad"><h2>How it works</h2>${how}</section>
    <form class="card pad" data-form="affiliate">
      <h2>Payout details</h2>
      ${payoutFields(a)}
      <p class="sub small">US affiliates who earn $2,000 or more in a year will get an email asking for a W-9 before we pay more. Outside the US we may ask for a W-8BEN.</p>
      <div><button class="btn primary" type="submit">Save details</button></div>
    </form>
  </div>`);
}

// For you: who is owed, and marking payouts as paid.
async function viewPayouts() {
  if (!S.profile.is_admin) return go('#/');
  main('<div class="wrap page"><p class="loading">Loading…</p></div>');
  const { data, error } = await sb.rpc('admin_affiliates');
  if (error) return main(`<div class="wrap page"><p class="loading">Couldn't load payouts.</p></div>`);
  const rows = data || [];
  const due = sum(rows.map((r) => Number(r.ready)));
  // The tax-form limit counts what you pay in a calendar year: paid so far plus this payout.
  const tax = (r) => {
    const yr = Number(r.paid_this_year) + Number(r.ready);
    if (r.tax_form_at) return '<span class="up">Tax form on file</span>';
    if (r.country === 'US' && yr >= 2000) return '<span class="bad-txt">W-9 needed before paying more</span>';
    if (r.country === 'US' && yr >= 1500) return '<span class="warn-txt">Close to $2,000: ask for a W-9</span>';
    if (r.country !== 'US' && yr >= 2000) return '<span class="warn-txt">Ask for a W-8BEN</span>';
    return '<span class="sub">Not needed yet</span>';
  };
  main(`<div class="wrap page" style="gap:24px">
    <div><a class="btn" href="#/settings">← Back to settings</a></div>
    <div><h1>Affiliate payouts</h1><p class="sub" style="margin-top:6px;font-size:15px">${rows.length} affiliate${rows.length === 1 ? '' : 's'} · ${usd(due)} ready to pay. Only sales at least 30 days old are ready.</p></div>
    <section class="card pad" style="gap:8px">
      <h2>Each month</h2>
      <ol class="how">
        <li>For each person with money <strong>ready</strong>, send that amount to their <strong>PayPal email</strong> in PayPal.</li>
        <li>Click <strong>Mark paid</strong> and paste the PayPal transaction ID.</li>
        <li>If someone shows <strong>W-9 needed</strong>, request a W-9 through your tax-form service first, then tick <strong>Tax form on file</strong>.</li>
      </ol>
    </section>
    ${rows.length ? rows.map((r) => `<div class="card payout-row">
      <div style="flex:2 1 240px"><p style="font-weight:700">${esc(r.payout_name)}</p>
        <p class="sub">${esc(r.payout_email)} · ${esc(countryName(r.country))}</p>
        <p class="sub small">Account: ${esc(r.account_email)} · ${int(r.sales)} sale${Number(r.sales) === 1 ? '' : 's'}</p></div>
      <div style="flex:1 1 150px"><p class="lbl">Ready</p><p style="font-size:22px;font-weight:700">${usd(r.ready)}</p><p class="sub small">${usd(r.waiting)} waiting</p></div>
      <div style="flex:1 1 190px"><p class="lbl">Paid this year</p><p class="sub">${usd(r.paid_this_year)}${Number(r.ready) > 0 ? ` · ${usd(Number(r.paid_this_year) + Number(r.ready))} after this payout` : ''}</p><p class="small">${tax(r)}</p></div>
      <div class="btns" style="flex:1 1 200px;justify-content:flex-end">
        <button class="btn" type="button" data-act="aff-copy" data-v="${esc(r.payout_email)}">Copy email</button>
        ${Number(r.ready) > 0 ? `<button class="btn primary" type="button" data-act="aff-paid" data-id="${r.user_id}" data-v="${usd(r.ready)}">Mark paid</button>` : ''}
        <label class="check small"><input type="checkbox" data-act="aff-tax" data-id="${r.user_id}" ${r.tax_form_at ? 'checked' : ''}> Tax form on file</label>
      </div>
    </div>`).join('') : '<div class="card"><p class="sub">No affiliates yet.</p></div>'}
  </div>`);
}

// ---------------------------------------------------------------------------
// The app on your home screen
// ---------------------------------------------------------------------------
let installPrompt = null; // Chrome/Android/desktop: the browser's own Install dialog
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; renderGetApp(); if (location.hash.startsWith('#/install') || location.hash.startsWith('#/settings')) route(); });
window.addEventListener('appinstalled', () => { installPrompt = null; localStorage.setItem('gig-installed', '1'); });
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => !/Android/i.test(navigator.userAgent) && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isPhone = () => matchMedia('(max-width: 820px) and (pointer: coarse)').matches;

// Banner above the sign-in card: how to keep the app on this device.
const SHARE_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>';
function renderGetApp() {
  const box = $('get-app');
  if (!box) return;
  if (isInstalled() || localStorage.getItem('gig-getapp-hide')) { box.hidden = true; return; }
  const android = /Android/i.test(navigator.userAgent);
  const how = installPrompt ? 'Add it to this device in one tap. No app store needed.'
    : isIOS() ? `In Safari, tap Share ${SHARE_ICON} then <strong>Add to Home Screen</strong>.`
    : android ? 'In Chrome, tap the <strong>⋮</strong> menu, then <strong>Install app</strong>.'
    : 'In Chrome or Edge, click the install icon in the address bar. On a Mac in Safari: <strong>File → Add to Dock</strong>.';
  box.innerHTML = `<img src="icons/icon-192.png" alt="" width="44" height="44">
    <div class="get-app-text"><p class="get-app-title">Use it like an app</p><p class="get-app-how">${how}</p></div>
    ${installPrompt ? '<button type="button" class="get-app-btn" id="get-app-install">Install</button>' : ''}
    <button type="button" class="get-app-x" id="get-app-x" aria-label="Hide this tip">✕</button>`;
  box.hidden = false;
  $('get-app-x').onclick = () => { localStorage.setItem('gig-getapp-hide', '1'); box.hidden = true; };
  const btn = $('get-app-install');
  if (btn) btn.onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; renderGetApp(); };
}

function installBanner() {
  if (isInstalled() || !isPhone() || localStorage.getItem('gig-install-hide') || localStorage.getItem('gig-installed')) return '';
  return `<section class="card" style="display:flex;align-items:center;gap:12px;margin-top:-6px">
    <img src="icons/icon-192.png" alt="" width="40" height="40" style="border-radius:10px;flex:none">
    <div style="flex:1 1 auto;min-width:0"><p style="font-weight:600">Get the app</p><p class="sub small">Add it to your home screen.</p></div>
    <a class="btn" href="#/install">How</a>
    <button class="btn link" type="button" data-act="install-hide" aria-label="Hide this" style="padding:8px">✕</button>
  </section>`;
}

function viewInstall() {
  const back = '<div><a class="btn" href="#/">← Back to dashboard</a></div>';
  const step = (n, html) => `<div style="display:flex;gap:12px;align-items:flex-start"><span class="num">${n}</span><p style="padding-top:3px;line-height:1.5">${html}</p></div>`;
  const ios = `<section class="card pad"><h2>iPhone or iPad</h2>
      ${step(1, 'Open this page in <strong>Safari</strong>.')}
      ${step(2, 'Tap the <strong>Share</strong> button (the square with an arrow pointing up).')}
      ${step(3, 'Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.')}
      ${step(4, 'Open the app from your home screen and sign in. Use the <strong>code from the email</strong>: the link in the email opens Safari, not the app.')}
    </section>`;
  const android = `<section class="card pad"><h2>Android</h2>
      ${step(1, 'Open this page in <strong>Chrome</strong>.')}
      ${step(2, 'Tap the <strong>⋮</strong> menu at the top right.')}
      ${step(3, 'Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>), then <strong>Install</strong>.')}
    </section>`;
  main(`<div class="wrap narrow page">${back}
    <div><h1>Get the app</h1><p class="sub" style="margin-top:6px;font-size:15px">Put CreatorTrack on your home screen. It opens full screen, like any other app. Nothing to download from an app store.</p></div>
    ${isInstalled() ? '<section class="card good"><p style="font-weight:600">You\'re using the app. All set!</p></section>' : ''}
    ${!isInstalled() && installPrompt ? '<section class="card pad" style="align-items:flex-start"><h2>Install in one tap</h2><p class="sub">Your browser can add the app for you.</p><button class="btn primary" type="button" data-act="install-now">Install the app</button></section>' : ''}
    ${isIOS() ? ios + android : android + ios}
    <section class="card pad"><h2>On a computer</h2><p class="sub">In Chrome or Edge, click the install icon at the right end of the address bar. On a Mac with Safari, choose <strong>File → Add to Dock</strong>.</p></section>
  </div>`);
}

// ---------------------------------------------------------------------------
// Brand deals: who owes you what, and when (Pro)
// ---------------------------------------------------------------------------
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayName = (d) => { const [y, m, day] = d.split('-').map(Number); return `${MONTHS[m - 1].slice(0, 3)} ${day}${y !== thisYear() ? `, ${y}` : ''}`; };
const daysBetween = (a, b) => Math.round((Date.UTC(...b.split('-').map((n, i) => (i === 1 ? n - 1 : +n))) - Date.UTC(...a.split('-').map((n, i) => (i === 1 ? n - 1 : +n)))) / 86400000);

function dealSummary() {
  const t = today();
  const unpaid = S.deals.filter((d) => !d.paid_on);
  const overdue = unpaid.filter((d) => d.due_on && d.due_on < t);
  const paidYear = S.deals.filter((d) => d.paid_on && d.paid_on.startsWith(`${thisYear()}-`));
  return {
    unpaid, overdue, paidYear,
    owed: sum(unpaid.map((d) => d.amount)), late: sum(overdue.map((d) => d.amount)), paid: sum(paidYear.map((d) => d.amount)),
  };
}

// December and January: point people to their year in review.
function yearCard() {
  const m = new Date().getMonth();
  if ((m !== 11 && m !== 0) || !S.months.length) return '';
  const y = reviewYear();
  return `<section class="card year-card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
    <div><p style="font-weight:700">Your ${y} in review</p><p class="sub">Your whole year on one page, plus a carousel to post.</p></div>
    <a class="btn ${isPro() ? 'primary' : ''}" href="#/year">See your year</a></section>`;
}

function dealStatus(d) {
  const t = today();
  if (d.paid_on) return `<span class="up">Paid ${dayName(d.paid_on)}</span>`;
  if (!d.due_on) return '<span class="sub">Not paid yet</span>';
  const n = daysBetween(t, d.due_on);
  if (n < 0) return `<span class="down">Overdue by ${-n} day${n === -1 ? '' : 's'} (due ${dayName(d.due_on)})</span>`;
  if (n === 0) return '<span style="color:#9a6b00;font-weight:600">Due today</span>';
  return `<span class="sub">Due ${dayName(d.due_on)}${n <= 7 ? ` · in ${n} day${n === 1 ? '' : 's'}` : ''}</span>`;
}

// Paid deals count as income: they go to a revenue stream, in the month they were paid.
const DEAL_STREAM = /brand|deal|ugc|sponsor|partner|collab/i;
const NEW_DEAL_STREAM = 'Brand deals';
function guessDealStream() { return S.streams.find((s) => DEAL_STREAM.test(s.name)) || null; }
// Paid deals waiting for a month you haven't logged yet, per stream.
function pendingDeals(key) {
  return S.deals.filter((d) => d.paid_on && d.stream_id && !d.in_income && d.paid_on.slice(0, 7) === key && S.streams.some((s) => s.id === d.stream_id));
}

function paidForm(d) {
  const guess = guessDealStream();
  const opts = [
    ...S.streams.map((s) => `<option value="${s.id}" ${guess?.id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`),
    ...(guess ? [] : [`<option value="new" selected>New stream: ${NEW_DEAL_STREAM}</option>`]),
    '<option value="">Don\'t add it to my income</option>',
  ].join('');
  return `<form class="card pad" data-form="deal-paid" data-id="${d.id}">
    <h2>Mark ${esc(d.brand)} as paid</h2>
    <div class="fields">
      <div><label class="field" for="ppd">Paid on</label><input class="inp" id="ppd" name="paid" type="date" required value="${today()}" max="${today()}"></div>
      <div style="flex:2 1 240px"><label class="field" for="pst">Add ${money(d.amount)} to this income stream</label><select class="inp" id="pst" name="stream">${opts}</select></div>
    </div>
    <p class="sub">It's added to your income for the month it was paid.${guess ? '' : ` You don't have a stream for deals yet, so we'll make one called "${NEW_DEAL_STREAM}".`}</p>
    <div class="btns"><button class="btn primary" type="submit">Mark as paid</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>
  </form>`;
}

// Add a paid deal to its month. If the month is logged, the amount goes in now;
// otherwise it's filled in for you when you log that month.
async function addDealIncome(deal, streamId) {
  const key = deal.paid_on.slice(0, 7);
  const m = S.months.find((x) => monthKey(x.month) === key);
  if (!m) return { key, now: false };
  const had = S.income.find((r) => r.month_id === m.id && r.stream_id === streamId);
  const amount = Number(had?.amount || 0) + Number(deal.amount);
  const r = await sb.from('stream_income').upsert({ month_id: m.id, stream_id: streamId, user_id: S.session.user.id, amount }, { onConflict: 'month_id,stream_id' });
  if (r.error) throw r.error;
  const u = await sb.from('deals').update({ in_income: true }).eq('id', deal.id);
  if (u.error) throw u.error;
  return { key, now: true };
}

function dealForm(d) {
  return `<form class="card pad" data-form="deal" data-id="${d ? d.id : ''}">
    <h2>${d ? 'Edit deal' : 'New brand deal'}</h2>
    <div class="fields">
      <div style="flex:2 1 220px"><label class="field" for="db">Brand</label><input class="inp" id="db" name="brand" required maxlength="80" placeholder="e.g. Nike" value="${esc(d?.brand || '')}"></div>
      <div><label class="field" for="da">Amount (${esc(S.profile.currency)})</label><div class="money-inp"><span aria-hidden="true">${esc(currencySymbol())}</span><input class="inp" id="da" name="amount" inputmode="decimal" required placeholder="2,500" value="${d ? int(d.amount) : ''}"></div></div>
    </div>
    <div class="fields">
      <div><label class="field" for="dag">Agreed on</label><input class="inp" id="dag" name="agreed" type="date" required value="${d?.agreed_on || today()}"></div>
      <div><label class="field" for="ddu">Payment due (optional)</label><input class="inp" id="ddu" name="due" type="date" value="${d?.due_on || ''}"></div>
      ${d ? `<div><label class="field" for="dpd">Paid on</label><input class="inp" id="dpd" name="paid" type="date" value="${d.paid_on || ''}"></div>` : ''}
    </div>
    <div><label class="field" for="dno">Note (optional)</label><input class="inp" id="dno" name="note" maxlength="300" placeholder="e.g. 1 video + 3 stories, invoice #102" value="${esc(d?.note || '')}"></div>
    ${d?.in_income ? `<p class="sub">This deal is already in your ${monthName(d.paid_on.slice(0, 7))} income. Changing it here doesn't change that month, so update the month too if the amount changes.</p>` : ''}
    <div class="btns"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="cancel">Cancel</button>${d ? `<button class="btn danger" type="button" data-act="delete-deal" data-id="${d.id}" style="margin-left:auto">Delete deal</button>` : ''}</div>
  </form>`;
}

function dealRow(d) {
  if (S.ui.editing === `deal:${d.id}`) return dealForm(d);
  if (S.ui.editing === `paid:${d.id}`) return paidForm(d);
  const st = d.paid_on && d.stream_id && S.streams.find((s) => s.id === d.stream_id);
  const where = st ? ` · ${d.in_income ? 'In' : 'Goes to'} ${monthName(d.paid_on.slice(0, 7))} income (${esc(st.name)})${d.in_income ? '' : ' when you log it'}` : '';
  return `<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px">
    <div style="flex:1 1 220px;min-width:0"><p style="font-weight:700">${esc(d.brand)}</p><p class="sub small">${dealStatus(d)}${where}${d.note ? ` · ${esc(d.note)}` : ''}</p></div>
    <p style="font-size:18px;font-weight:700">${money(d.amount)}</p>
    <div class="btns">
      ${d.paid_on ? '' : `<button class="btn" type="button" data-act="deal-paid" data-id="${d.id}">Mark as paid</button>`}
      <button class="btn" type="button" data-act="edit" data-id="deal:${d.id}">Edit</button>
    </div>
  </div>`;
}

function viewDeals() {
  const back = '';
  if (!isPro()) {
    return main(`<div class="wrap narrow page">${back}
      <div><h1>Brand Deal/UGC Manager</h1><p class="sub" style="margin-top:6px;font-size:15px">Keep track of every brand deal and UGC job: what you agreed, when it's due and whether it's paid.</p></div>
      <div class="card pro" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">${ICON.lock}<div style="flex:1 1 320px"><p style="font-weight:700">The Brand Deal/UGC Manager is part of Pro</p><p class="sub">See what brands still owe you, spot overdue invoices and how much deals paid you this year.</p></div><a class="btn dark" href="#/settings">Get Pro · ${'$'}${proPrice()} once</a></div>
      ${S.deals.length ? `<section class="section"><h2>Your deals</h2>${S.deals.map(dealRow).join('')}</section>` : ''}
    </div>`);
  }
  const s = dealSummary();
  const ed = S.ui.editing;
  const unpaid = [...s.unpaid].sort((a, b) => (a.due_on || '9999') < (b.due_on || '9999') ? -1 : (a.due_on || '9999') > (b.due_on || '9999') ? 1 : a.agreed_on < b.agreed_on ? -1 : 1);
  const paid = S.deals.filter((d) => d.paid_on).sort((a, b) => (a.paid_on < b.paid_on ? 1 : -1));
  const stat = (label, value, note, cls = '') => `<div class="card ${cls}"><p class="lbl">${label}</p><p class="big">${value}</p><p class="sub">${note}</p></div>`;
  main(`<div class="wrap narrow page" style="gap:24px">
    ${back}
    <div class="page-head">
      <div><h1>Brand Deal/UGC Manager</h1><p class="sub" style="margin-top:6px;font-size:15px">Every brand deal and UGC job: what you agreed, when it's due and whether it's paid.</p></div>
      ${ed === 'deal:new' ? '' : '<button class="btn primary" type="button" data-act="edit" data-id="deal:new">+ Add a deal</button>'}
    </div>
    ${ed === 'deal:new' ? dealForm() : ''}
    ${S.deals.length ? `<div class="row-wrap">
      ${stat('Waiting to be paid', money(s.owed), `${s.unpaid.length} deal${s.unpaid.length === 1 ? '' : 's'}`)}
      ${stat('Overdue', `<span class="${s.late ? 'down' : ''}" style="font-weight:700">${money(s.late)}</span>`, s.overdue.length ? `${s.overdue.length} past the due date` : 'Nothing overdue')}
      ${stat(`Paid in ${thisYear()}`, money(s.paid), `${s.paidYear.length} deal${s.paidYear.length === 1 ? '' : 's'}`, 'good')}
    </div>` : ''}
    <section class="section"><h2>Waiting to be paid</h2>
      ${unpaid.length ? unpaid.map(dealRow).join('') : `<div class="card"><p class="sub">${S.deals.length ? 'Nothing waiting. Every deal is paid.' : 'No deals yet. Add one when you agree a deal with a brand.'}</p></div>`}
    </section>
    ${paid.length ? `<section class="section"><div class="section-head"><h2>Paid</h2><button class="btn link" type="button" data-act="toggle-paid">${S.ui.showPaid ? 'Hide' : `Show (${paid.length})`}</button></div>${S.ui.showPaid ? paid.map(dealRow).join('') : ''}</section>` : ''}
    <p class="sub small">When you mark a deal as paid, it's added to your income for the month it was paid. If you haven't logged that month yet, it's filled in for you when you do.</p>
  </div>`);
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
  const pending = pendingDeals(key);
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
          <div style="display:flex;align-items:center;gap:12px">${platformIcon(p.platform)}<div><h2>${esc(platformLabel(p.platform))}</h2><p class="sub">${esc(p.account_name)}</p></div></div>
          <div class="fields">
            <div><label class="field" for="f-${p.id}">Followers at month end</label><input class="inp" id="f-${p.id}" name="f:${p.id}" inputmode="numeric" value="${v?.followers != null ? int(v.followers) : ''}">${b?.followers != null ? `<p class="sub small" style="margin-top:6px">${monthName(before.key)}: ${int(b.followers)}</p>` : ''}</div>
            <div><label class="field" for="v-${p.id}">Views this month</label><input class="inp" id="v-${p.id}" name="v:${p.id}" inputmode="numeric" value="${v?.views != null ? int(v.views) : ''}">${b?.views != null ? `<p class="sub small" style="margin-top:6px">${monthName(before.key)}: ${int(b.views)}</p>` : ''}</div>
            <div><label class="field" for="p-${p.id}">Posts published this month</label><input class="inp" id="p-${p.id}" name="p:${p.id}" inputmode="numeric" value="${v?.posts != null ? int(v.posts) : ''}">${b?.posts != null ? `<p class="sub small" style="margin-top:6px">${monthName(before.key)}: ${int(b.posts)}</p>` : ''}</div>
          </div>
        </section>`;
      }).join('')}
      <section class="card pad">
        <h2>Income this month</h2>
        <p class="sub">Before tax. Leave a stream empty if it earned nothing.</p>
        ${S.streams.length ? '' : '<p class="note-box">Add where your money comes from (your revenue streams) in <a href="#/settings">Settings</a>, then log your income here.</p>'}
        ${S.streams.map((s) => {
          const dl = cur ? [] : pending.filter((x) => x.stream_id === s.id);
          const val = cur?.byStream[s.id] ? int(cur.byStream[s.id]) : dl.length ? int(sum(dl.map((x) => x.amount))) : '';
          return `<div><label class="field" for="i-${s.id}">${esc(s.name)} (${esc(S.profile.currency)})</label><div class="money-inp"><span aria-hidden="true">${esc(currencySymbol())}</span><input class="inp" id="i-${s.id}" name="i:${s.id}" inputmode="decimal" data-act="recalc" placeholder="0" value="${val}"></div>${dl.length ? `<p class="sub small" style="margin-top:4px">Includes paid deals: ${dl.map((x) => `${esc(x.brand)} ${money(x.amount)}`).join(', ')}</p>` : ''}</div>`;
        }).join('')}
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
  const stats = S.platforms.map((p) => ({ month_id: m.id, platform_id: p.id, user_id: uid, followers: num(f.elements[`f:${p.id}`].value), views: num(f.elements[`v:${p.id}`].value), posts: num(f.elements[`p:${p.id}`].value) }));
  const income = S.streams.map((s) => ({ month_id: m.id, stream_id: s.id, user_id: uid, amount: num(f.elements[`i:${s.id}`].value) || 0 }));
  if (stats.some((r) => (r.followers ?? 0) < 0 || (r.views ?? 0) < 0 || (r.posts ?? 0) < 0) || income.some((r) => r.amount < 0)) return toast('Numbers can\'t be negative.', true);
  const r1 = await sb.from('platform_stats').upsert(stats, { onConflict: 'month_id,platform_id' });
  if (r1.error) throw r1.error;
  const r2 = await sb.from('stream_income').upsert(income, { onConflict: 'month_id,stream_id' });
  if (r2.error) throw r2.error;
  const waiting = pendingDeals(key).map((x) => x.id);
  if (waiting.length) { const r3 = await sb.from('deals').update({ in_income: true }).in('id', waiting); if (r3.error) throw r3.error; }
  await loadAll();
  toast(`${monthName(key)} saved.`);
  go('#/');
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------
function viewGoals() {
  const rows = monthRows();
  const { open, bought } = goalProgress(rows);
  const pro = isPro();
  const yearly = isYearly();
  const canAdd = pro || open.length < FREE.openGoals;
  const ed = S.ui.editing;
  const toggle = `<div class="seg" role="tablist" aria-label="Type of goal">
    <button type="button" role="tab" class="${yearly ? '' : 'on'}" aria-selected="${!yearly}" data-act="goal-mode" data-mode="items">Save for things</button>
    <button type="button" role="tab" class="${yearly ? 'on' : ''}" aria-selected="${yearly}" data-act="goal-mode" data-mode="yearly">Yearly income goal</button>
  </div>`;

  if (yearly) {
    const years = [...new Set(rows.map((r) => Number(r.key.slice(0, 4))))].filter((y) => y < thisYear()).sort((x, y) => y - x);
    const target = Number(S.profile.yearly_target || 0);
    return main(`<div class="wrap narrow page" style="gap:24px">
    <div><a class="btn" href="#/">← Back to dashboard</a></div>
    <div><h1>Goals</h1><p class="sub" style="margin-top:6px;font-size:15px">Set how much you want to earn each year. All your income before tax counts, January to December.</p></div>
    ${toggle}
    <form class="card pad" data-form="yearly">
      <h2>Your yearly income goal</h2>
      <div class="fields"><div><label class="field" for="yt">Goal for each year (${esc(S.profile.currency)})</label><div class="money-inp"><span aria-hidden="true">${esc(currencySymbol())}</span><input class="inp" id="yt" name="target" inputmode="decimal" required placeholder="100,000" value="${target ? int(target) : ''}"></div></div></div>
      <div><button class="btn primary" type="submit">Save goal</button></div>
    </form>
    <section class="section"><h2>This year</h2>${yearlyCard(rows)}</section>
    ${years.length ? `<section class="section"><h2>Past years</h2><div class="card" style="padding:6px 18px">${years.map((y) => {
      const made = yearIncome(rows, y); const diff = made - target;
      return `<div class="muted-row"><strong>${y}</strong><span>${money(made)} ${target ? `<span class="${diff >= 0 ? 'up' : 'sub'}">· ${diff >= 0 ? `${money(diff)} over` : `${money(-diff)} short`}</span>` : ''}</span></div>`;
    }).join('')}</div></section>` : ''}
    <p class="sub small">Your item goals are kept. Switch back any time to see them.</p>
    </div>`);
  }

  main(`<div class="wrap narrow page" style="gap:24px">
  <div><a class="btn" href="#/">← Back to dashboard</a></div>
  <div class="page-head">
    <div><h1>Goals</h1><p class="sub" style="margin-top:6px;font-size:15px">Your after-tax money fills your goals from the top down.${pro ? ' Use the arrows to change the order.' : ''}</p></div>
    ${canAdd && ed !== 'goal:new' ? '<button class="btn primary" type="button" data-act="edit" data-id="goal:new">+ Add goal</button>' : ''}
  </div>
  ${toggle}
  ${ed === 'goal:new' ? goalForm() : ''}
  <section class="section">
    <h2>Saving for</h2>
    ${open.length ? open.map((g, i) => (ed === `goal:${g.id}` ? goalForm(g) : S.ui.buying === g.id ? buyForm(g) : goalCard(g, true, i, open.length))).join('') : '<div class="card"><p class="sub">No open goals. Add one to start filling it.</p></div>'}
  </section>
  ${!pro ? `<div class="card pro" style="display:flex;flex-wrap:wrap;align-items:center;gap:16px">${ICON.lock}<div style="flex:1 1 320px"><p style="font-weight:700">Saving for more than one thing?</p><p class="sub">Pro gives you unlimited goals, funded in the order you choose.</p></div><a class="btn dark" href="#/settings">Get Pro · ${'$'}${proPrice()} once</a></div>` : ''}
  ${bought.length ? `<section class="section"><h2>Achieved</h2>${bought.map(boughtCard).join('')}</section>` : ''}
  </div>`);
}

function goalForm(g) {
  return `<form class="card pad" data-form="goal" data-id="${g ? g.id : ''}">
    <h2>${g ? 'Edit goal' : 'New goal'}</h2>
    <div class="fields">
      <div style="flex:2 1 260px"><label class="field" for="gn">Name</label><input class="inp" id="gn" name="name" required value="${esc(g?.name || '')}"></div>
      <div><label class="field" for="gp">Price</label><input class="inp" id="gp" name="price" inputmode="decimal" required value="${g ? int(g.price) : ''}"></div>
    </div>
    ${isPro() ? `<div class="pic-field">
      <div class="goal-pic sm ${goalPic(g) ? 'has-img' : ''}" id="gpic-preview">${goalPic(g) || ICON.goal}</div>
      <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">
        <span class="field" style="margin:0">Picture</span>
        <label class="btn" for="gimg">${g?.image_path ? 'Change picture' : 'Choose a picture'}</label>
        <input id="gimg" name="image" type="file" accept="image/*" data-act="pick-pic" class="visually-hidden">
        ${g?.image_path ? '<label class="check"><input type="checkbox" name="remove_image" data-act="drop-pic"> Remove the picture</label>' : ''}
      </div>
    </div>` : `<p class="sub small" style="display:flex;gap:8px;align-items:center">${ICON.lock} Add a picture of your goal with Pro.</p>`}
    <div class="btns"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="cancel">Cancel</button>${g ? `<button class="btn danger" type="button" data-act="delete-goal" data-id="${g.id}" style="margin-left:auto">Delete goal</button>` : ''}</div>
  </form>`;
}

function buyForm(g) {
  const today = new Date().toISOString().slice(0, 10);
  return `<form class="card pad" data-form="buy" data-id="${g.id}">
    <h2>Mark ${esc(g.name)} as achieved</h2>
    <div class="fields">
      <div><label class="field" for="bp">What did it cost?</label><input class="inp" id="bp" name="price" inputmode="decimal" required value="${int(g.price)}"></div>
      <div><label class="field" for="bd">When?</label><input class="inp" id="bd" name="date" type="date" required value="${today}"></div>
    </div>
    <p class="sub">The price comes out of your saved money; anything left over flows to your next goal.</p>
    <div class="btns"><button class="btn primary" type="submit">Mark as achieved</button><button class="btn" type="button" data-act="cancel">Cancel</button></div>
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
// Back from Stripe (#/settings?paid=1): Pro turns on once Stripe's webhook
// has reached us, usually within seconds. Check again for up to a minute.
let paidWatch = 0;
function watchPayment() {
  if (paidWatch) return;
  let tries = 0;
  paidWatch = setInterval(async () => {
    tries++;
    const { data } = await sb.from('profiles').select('*').single();
    if (data?.is_pro || tries >= 30) {
      clearInterval(paidWatch); paidWatch = 0;
      if (data?.is_pro) { await loadAll(); toast('Welcome to Pro! Everything is unlocked.'); history.replaceState(null, '', '#/settings'); route(); }
      else { history.replaceState(null, '', '#/settings'); route(); toast('Your payment is still being confirmed. Refresh in a minute, or contact us if Pro doesn\'t turn on.', true); }
    }
  }, 2000);
}

function viewSettings(params) {
  const pro = isPro();
  const paying = !pro && params?.get('paid') === '1';
  if (paying) watchPayment();
  const head = (title, note) => `<div class="set-head"><h2>${title}</h2>${note ? `<p class="sub">${note}</p>` : ''}</div>`;
  const saveRow = '<div class="set-save"><button class="btn primary" type="submit">Save changes</button></div>';

  main(`<div class="wrap narrow page" style="gap:24px">
  <h1>Settings</h1>

  ${paying ? `<section class="card pad pro">${head('Thank you! Finishing your upgrade…', 'Stripe is confirming your payment. Pro turns on here in a few seconds. You can stay on this page.')}</section>` : pro ? `<section class="card pad pro">${head('Your plan: Pro', 'Unlimited platforms, streams and goals, all your history and charts. Thank you!')}</section>` : `
  <section class="card pad pro">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:16px">
      ${head('Your plan: Free', isReferred() ? `Get Pro for <s>$${PRO_PRICE}</s> <strong>$${PRO_PRICE_REFERRED}</strong>: $${PRO_PRICE - PRO_PRICE_REFERRED} off from your affiliate link. One-time payment, no subscription.` : `Get Pro for $${PRO_PRICE}. One-time payment, no subscription.`)}
      <button class="btn dark" type="button" data-act="upgrade">Upgrade to Pro</button>
    </div>
    <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:15px;line-height:1.4">
      <li>Unlimited platforms and accounts</li><li>Unlimited revenue streams</li><li>Unlimited goals, with photos</li><li>All your history, not just the last 3 months</li><li>Charts</li><li>Brand Deal/UGC Manager: see who still owes you, with paid deals added to your income</li><li>Share pictures your way: pick what's shown, 4 extra styles, reach per platform</li><li>Year in Review: a carousel post of your year</li>
    </ul>
    <div style="height:1px;background:#efdfae"></div>
    <form data-form="redeem">
      <label class="field" for="code">Have a Pro code?</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp" id="code" name="code" required autocomplete="off" spellcheck="false" placeholder="PRO-XXXX-XXXX" style="flex:1 1 220px;width:auto;text-transform:uppercase;letter-spacing:.06em"><button class="btn dark" type="submit">Redeem</button></div>
    </form>
  </section>`}

  <form data-form="settings" class="page" style="gap:24px;padding:0">
    <section class="card pad">
      ${head('Platforms', 'The accounts you log followers, views and posts for each month.')}
      <div data-rows="platform">${S.platforms.map((p) => platformRow(p.id, p)).join('')}</div>
      ${addButton('platform')}
      ${saveRow}
    </section>

    <section class="card pad">
      ${head('Revenue streams', 'Where your income comes from. Each one gets its own box when you log a month.')}
      <div data-rows="stream">${S.streams.map((s) => streamRow(s.id, s)).join('')}</div>
      ${addButton('stream')}
      ${saveRow}
    </section>

    <section class="card pad">
      ${head('Money', 'Your currency, and how much of your income to set aside for tax.')}
      <div class="fields">
        <div><label class="field" for="cur">Currency</label>${currencySelect('cur', 'currency', S.profile.currency)}</div>
        <div><label class="field" for="tax">Set aside for tax</label><div style="display:flex;align-items:center;gap:8px"><input class="inp" id="tax" name="tax" inputmode="decimal" value="${Number(S.profile.tax_rate)}"><strong>%</strong></div></div>
      </div>
      ${saveRow}
    </section>
  </form>

  <section class="card pad refer-card">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">
      ${head('Earn $10 per referral', S.aff ? `${S.aff.sales} Pro sale${S.aff.sales === 1 ? '' : 's'} from your link so far.` : 'Share your link. When someone you invite buys Pro, you get $10 by PayPal.')}
      <a class="btn ${S.aff ? '' : 'primary'}" href="#/refer">${S.aff ? 'Your link and earnings' : 'Get your link'}</a>
    </div>
  </section>
  ${S.profile.is_admin ? `<section class="card pad">${head('Affiliate payouts', 'Only you see this.')}<div><a class="btn" href="#/payouts">Open payouts</a></div></section>` : ''}

  <section class="card pad">
    ${head('Account', '')}
    <div>
      <div class="muted-row"><span>Email</span><strong>${esc(S.session.user.email)}</strong></div>
      <div class="muted-row"><label for="remind" style="font-size:15px">Email me on the 1st of each month to log the month before</label><input id="remind" type="checkbox" data-act="reminders" style="width:20px;height:20px" ${S.profile.reminder_opt_in !== false ? 'checked' : ''}></div>
      <div class="muted-row"><label for="opt" style="font-size:15px">Send me product updates and tips</label><input id="opt" type="checkbox" data-act="optin" style="width:20px;height:20px" ${S.profile.marketing_opt_in ? 'checked' : ''}></div>
      ${isInstalled() ? '' : '<div class="muted-row"><span>Put the app on your home screen</span><a class="btn" href="#/install">How to install</a></div>'}
      <div class="muted-row"><span>Download all my data (CSV)</span><button class="btn" type="button" data-act="csv">Download</button></div>
      <div class="muted-row"><span>Sign out on this device</span><button class="btn" type="button" data-act="signout">Sign out</button></div>
      <div class="muted-row"><span><span style="font-weight:600;color:#b3261e">Delete my account</span><br><span class="sub">We'll email you a link to confirm. Nothing is deleted until you click it.<br>Then all your data is removed for good.</span></span><button class="btn danger" type="button" data-act="delete-request">Email me a delete link</button></div>
    </div>
  </section>
  </div>`);
  updateAddButtons();
}

const rowLimit = { platform: () => (isPro() ? Infinity : FREE.platforms), stream: () => (isPro() ? Infinity : FREE.streams) };
const addButton = (kind) => `<div class="set-add"><button class="btn" type="button" data-act="add-row" data-kind="${kind}">+ Add ${kind === 'platform' ? 'a platform' : 'a stream'}</button><span class="sub" data-limit="${kind}" hidden>More ${kind === 'platform' ? 'platforms and accounts' : 'streams'} with Pro</span></div>`;

function updateAddButtons() {
  for (const kind of ['platform', 'stream']) {
    const full = document.querySelectorAll(`[data-rows="${kind}"] > .set-row`).length >= rowLimit[kind]();
    const btn = document.querySelector(`[data-act="add-row"][data-kind="${kind}"]`);
    if (btn) btn.hidden = full;
    const note = document.querySelector(`[data-limit="${kind}"]`);
    if (note) note.hidden = !full;
  }
}

function platformRow(key, p) {
  const known = !p || PLATFORMS.includes(p.platform);
  const pick = known ? (p?.platform || 'YouTube') : 'Other';
  return `<div class="set-row" data-key="${key}">
    <div><label class="field" for="pp-${key}">Platform</label><select class="inp" id="pp-${key}" name="pp:${key}" data-act="plat-select">${PLATFORMS.map((x) => `<option value="${x}" ${x === pick ? 'selected' : ''}>${platformLabel(x)}</option>`).join('')}</select></div>
    <div data-other ${pick === 'Other' ? '' : 'hidden'}><label class="field" for="po-${key}">Platform name</label><input class="inp" id="po-${key}" name="po:${key}" maxlength="20" placeholder="e.g. Twitch" value="${known ? '' : esc(p.platform)}"></div>
    <div><label class="field" for="pa-${key}">Account name</label><input class="inp" id="pa-${key}" name="pa:${key}" placeholder="@yourchannel" value="${esc(p?.account_name || '')}"></div>
    ${p ? `<button class="btn danger" type="button" data-act="delete-item" data-id="platform:${p.id}">Delete</button>` : '<button class="btn" type="button" data-act="remove-row">Remove</button>'}
  </div>`;
}

function streamRow(key, s) {
  return `<div class="set-row" data-key="${key}">
    <div><label class="field" for="sn-${key}">Stream name</label><input class="inp" id="sn-${key}" name="sn:${key}" placeholder="e.g. Brand deals" value="${esc(s?.name || '')}"></div>
    ${s ? `<button class="btn danger" type="button" data-act="delete-item" data-id="stream:${s.id}">Delete</button>` : '<button class="btn" type="button" data-act="remove-row">Remove</button>'}
  </div>`;
}

let newRowCount = 0;

// Saves every section of the settings page at once, then goes to the dashboard.
async function saveSettings(f) {
  const d = new FormData(f);
  const tax = num(d.get('tax'));
  if (tax == null || tax < 0 || tax > 100) return toast('Tax must be a number from 0 to 100.', true);

  const platforms = [...f.querySelectorAll('[data-rows="platform"] > .set-row')].map((r) => {
    const k = r.dataset.key;
    const pick = d.get(`pp:${k}`);
    return { k, platform: pick === 'Other' ? String(d.get(`po:${k}`) || '').trim() : pick, account_name: String(d.get(`pa:${k}`) || '').trim() };
  });
  const streams = [...f.querySelectorAll('[data-rows="stream"] > .set-row')].map((r) => ({ k: r.dataset.key, name: String(d.get(`sn:${r.dataset.key}`) || '').trim() }));
  const isNew = (k) => k.startsWith('new');

  for (const p of platforms) {
    if (isNew(p.k) && !p.account_name && (d.get(`pp:${p.k}`) !== 'Other' || !p.platform)) continue; // blank new row
    if (!p.platform) return toast('Type a name for each "Other" platform.', true);
    if (!p.account_name) return toast('Each platform needs an account name.', true);
  }
  for (const s of streams) if (!s.name && !isNew(s.k)) return toast('Each stream needs a name. Use Delete to remove one.', true);

  const steps = [];
  const pr = await sb.from('profiles').update({ currency: d.get('currency'), tax_rate: tax }).eq('id', S.session.user.id);
  if (pr.error) throw pr.error;

  let order = S.platforms.length;
  for (const p of platforms) {
    const row = { platform: p.platform, account_name: p.account_name };
    if (!isNew(p.k)) {
      const old = S.platforms.find((x) => x.id === p.k);
      if (old && (old.platform !== row.platform || old.account_name !== row.account_name)) steps.push(sb.from('platforms').update(row).eq('id', p.k));
    } else if (p.account_name) steps.push(sb.from('platforms').insert({ ...row, sort_order: order++ }));
  }
  order = S.streams.length;
  for (const s of streams) {
    if (!isNew(s.k)) {
      const old = S.streams.find((x) => x.id === s.k);
      if (old && old.name !== s.name) steps.push(sb.from('streams').update({ name: s.name }).eq('id', s.k));
    } else if (s.name) steps.push(sb.from('streams').insert({ name: s.name, sort_order: order++ }));
  }
  // One at a time, so the free-plan limit is checked in order.
  for (const step of steps) { const { error } = await step; if (error) throw error; }

  await loadAll();
  toast('Saved.');
  go('#/');
}

function downloadCsv() {
  const rows = monthRows().slice().reverse();
  const head = ['Month', ...S.platforms.flatMap((p) => [`${platformLabel(p.platform)} ${p.account_name} followers`, `${platformLabel(p.platform)} ${p.account_name} views`, `${platformLabel(p.platform)} ${p.account_name} posts`]), ...S.streams.map((s) => s.name), 'Total income', `Tax (${Number(S.profile.tax_rate)}%)`, 'After tax'];
  const lines = rows.map((r) => [
    r.key,
    ...S.platforms.flatMap((p) => [r.byPlatform[p.id]?.followers ?? '', r.byPlatform[p.id]?.views ?? '', r.byPlatform[p.id]?.posts ?? '']),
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
    <div class="brand"><span class="brand-mark">${ICON.logo}</span>CreatorTrack</div>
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
  try { // remove goal pictures too; the database rows go with the account
    const { data: u } = await sb.auth.getUser();
    const { data: files } = await sb.storage.from(PICS).list(u.user.id, { limit: 1000 });
    if (files?.length) await sb.storage.from(PICS).remove(files.map((f) => `${u.user.id}/${f.name}`));
  } catch { /* the account still gets deleted */ }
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
  $('message-box').innerHTML = `<div class="brand"><span class="brand-mark">${ICON.logo}</span>CreatorTrack</div><h1>Your account is deleted</h1><p class="sub">All your data has been removed. Thanks for trying CreatorTrack.</p>`;
  show('v-message');
}

// ---------------------------------------------------------------------------
// "Turn off reminders" link from the monthly email (works signed out)
// ---------------------------------------------------------------------------
async function turnOffReminders(token) {
  const box = (title, text) => {
    $('message-box').innerHTML = `<div class="brand"><span class="brand-mark">${ICON.logo}</span>CreatorTrack</div>
      <h1>${title}</h1><p class="sub">${text}</p><a class="btn" href="${location.pathname}">Open CreatorTrack</a>`;
    show('v-message');
  };
  box('One moment…', 'Turning off your monthly reminders.');
  const { data, error } = await sb.rpc('unsubscribe_reminders', { p_token: token });
  history.replaceState(null, '', location.pathname);
  if (error) return box('That didn\'t work', 'Please try the link again in a minute, or turn reminders off in Settings.');
  box(data === false ? 'Link not recognised' : 'Reminders are off',
    data === false ? 'This link is out of date. You can turn reminders off in Settings.' : 'You won\'t get the monthly reminder email anymore. You can turn it back on any time in Settings.');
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
    'ref-copy': async () => { try { await navigator.clipboard.writeText(refLink()); toast('Link copied.'); } catch { $('ref-link').select(); toast('Press Copy on your keyboard to copy it.'); } },
    'ref-share': async () => { try { await navigator.share({ text: `I track my creator growth, income and goals with this. Try it free, and get $${PRO_PRICE - PRO_PRICE_REFERRED} off Pro with my link:`, url: refLink() }); } catch { /* closed */ } },
    'aff-copy': async () => { try { await navigator.clipboard.writeText(el.dataset.v); toast('PayPal email copied.'); } catch { toast(el.dataset.v); } },
    'aff-paid': () => {
      const ref = prompt(`Paid ${el.dataset.v} in PayPal? Paste the PayPal transaction ID (optional), then OK.`);
      if (ref === null) return;
      busy(el, async () => {
        const { data, error } = await sb.rpc('admin_mark_paid', { p_affiliate: id, p_reference: ref });
        if (error) throw error;
        toast(`Marked $${Number(data).toFixed(2)} as paid.`); viewPayouts();
      });
    },
    suggest: () => {
      const boxes = ['s1', 's2', 's3'].map($).filter(Boolean);
      const empty = boxes.find((i) => !i.value.trim());
      if (empty) empty.value = el.dataset.v;
      else if (boxes.length === 1) boxes[0].value = el.dataset.v;
      else toast(`All ${boxes.length} streams are filled. Change one by typing over it.`);
    },
    'legend-toggle': () => {
      const list = ((S.ui.hidden ||= {})[el.dataset.kind] ||= []);
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.push(id);
      route();
    },
    'legend-all': () => { (S.ui.hidden ||= {})[el.dataset.kind] = []; route(); },
    unachieve: () => busy(el, async () => {
      const { error } = await sb.from('goals').update({ bought_on: null, bought_price: null }).eq('id', id);
      if (error) {
        if (String(error.message).includes('free_limit')) return toast('The free plan has 1 open goal. Achieve or delete your open goal first, or get Pro.', true);
        throw error;
      }
      await loadAll(); toast('Moved back to your open goals.'); route();
    }),
    'goal-mode': () => busy(el, async () => {
      const mode = el.dataset.mode;
      if (mode === S.profile.goal_mode) return;
      const { error } = await sb.from('profiles').update({ goal_mode: mode }).eq('id', S.session.user.id);
      if (error) throw error;
      await loadAll(); route();
    }),
    'toggle-achieved': () => { S.ui.showAchieved = !S.ui.showAchieved; route(); },
    'toggle-paid': () => { S.ui.showPaid = !S.ui.showPaid; route(); },
    'deal-paid': () => { S.ui.editing = `paid:${id}`; S.ui.buying = null; route(); },
    'delete-deal': () => confirm(S.deals.find((x) => x.id === id)?.in_income ? 'Delete this deal? Its money stays in that month\'s income. Edit the month if you want to take it out.' : 'Delete this deal?') && busy(el, async () => {
      const { error } = await sb.from('deals').delete().eq('id', id); if (error) throw error;
      S.ui.editing = null; await loadAll(); route();
    }),
    edit: () => { S.ui.editing = id; S.ui.buying = null; route(); },
    cancel: () => { S.ui.editing = null; S.ui.buying = null; route(); },
    buy: () => { S.ui.buying = id; S.ui.editing = null; route(); },
    'goal-up': () => busy(el, () => moveGoal(id, -1)),
    'goal-down': () => busy(el, () => moveGoal(id, 1)),
    'delete-goal': () => confirm('Delete this goal?') && busy(el, async () => {
      const pic = S.goals.find((g) => g.id === id)?.image_path;
      const { error } = await sb.from('goals').delete().eq('id', id); if (error) throw error;
      if (pic) await sb.storage.from(PICS).remove([pic]);
      S.ui.editing = null; await loadAll(); route();
    }),
    'delete-item': () => {
      const [kind, itemId] = id.split(':');
      const what = kind === 'platform' ? 'platform and all its logged followers, views and posts' : 'stream and all its logged income';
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
    'add-row': () => {
      const kind = el.dataset.kind;
      const key = `new${++newRowCount}`;
      document.querySelector(`[data-rows="${kind}"]`).insertAdjacentHTML('beforeend', kind === 'platform' ? platformRow(key) : streamRow(key));
      updateAddButtons();
      document.querySelector(`[data-rows="${kind}"] > .set-row:last-child input:not([hidden] input), [data-rows="${kind}"] > .set-row:last-child select`)?.focus();
    },
    'remove-row': () => { el.closest('.set-row').remove(); updateAddButtons(); },
    upgrade: () => {
      const c = window.CT_CONFIG;
      const url = (isReferred() && c.proPaymentLinkReferred) || c.proPaymentLink;
      if (!url) { toast('Payments open soon. Have a Pro code? Enter it below.'); $('code')?.focus(); return; }
      const q = new URLSearchParams({ client_reference_id: S.session.user.id, prefilled_email: S.session.user.email });
      location.href = `${url}${url.includes('?') ? '&' : '?'}${q}`;
    },
    csv: downloadCsv,
    'install-hide': () => { localStorage.setItem('gig-install-hide', '1'); route(); },
    'install-now': async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      installPrompt = null;
      if (outcome === 'accepted') toast('Installed. Find CreatorTrack on your home screen.');
      route();
    },
    'share-download': downloadShare,
    'year-download': downloadYear,
    'year-send': sendYear,
    'share-send': sendShare,
    signout: () => { // forget the page you were on, so the next sign-in starts on the dashboard
      history.replaceState(null, '', location.pathname + location.search);
      return sb.auth.signOut({ scope: 'local' }); // only this device; the others stay signed in
    },
    'delete-request': () => busy(el, requestDelete),
    'delete-confirm': () => confirmDelete(el),
  };
  if (actions[act]) { e.preventDefault(); actions[act](); }
});

document.addEventListener('change', (e) => {
  const act = e.target.dataset?.act;
  if (act === 'pick-month') go(`#/log?m=${e.target.value}`);
  if (act === 'goal-type') {
    document.querySelectorAll('[data-goal]').forEach((box) => {
      box.hidden = box.dataset.goal !== e.target.value;
      box.querySelectorAll('input').forEach((i) => { i.required = !box.hidden; });
    });
  }
  if (act === 'stream-sort') { S.ui.streamSort = e.target.value; route(); }
  if (act === 'plat-sort') { S.ui.platSort = e.target.value; route(); }
  if (act === 'chart-kind') { S.ui.chart = e.target.value; route(); }
  if (act === 'share-opt') { readShareOptions(); drawShare(); }
  if (act === 'aff-tax') {
    sb.rpc('admin_set_tax_form', { p_affiliate: e.target.dataset.id, p_on_file: e.target.checked })
      .then(({ error }) => { if (error) { toast('Something went wrong. Please try again.', true); e.target.checked = !e.target.checked; } else viewPayouts(); });
  }
  if (act === 'pick-pic' && e.target.files?.[0]) {
    const box = $('gpic-preview');
    box.classList.add('has-img');
    box.innerHTML = `<img src="${URL.createObjectURL(e.target.files[0])}" alt="New picture">`;
    const drop = document.querySelector('[name="remove_image"]'); if (drop) drop.checked = false;
  }
  if (act === 'drop-pic') $('gpic-preview').style.opacity = e.target.checked ? '.35' : '';
  if (act === 'year-pick') go(`#/year?y=${e.target.value}`);
  if (act === 'year-opt') {
    const box = document.querySelector('[data-form="year"]');
    Object.assign(S.ui.year, { size: box.querySelector('[name="size"]:checked').value, theme: box.querySelector('[name="theme"]:checked').value, hide: box.querySelector('[name="hide"]').checked, split: box.querySelector('[name="split"]').checked });
    for (const [k] of YEAR_PARTS) S.ui.year.parts[k] = box.querySelector(`[name="part:${k}"]`).checked;
    drawYearSlides();
  }
  if (act === 'platform-pick') { const o = document.querySelector('[data-other]'); o.hidden = e.target.value !== 'Other'; if (!o.hidden) $('pother').focus(); }
  if (act === 'plat-select') { const o = e.target.closest('.set-row').querySelector('[data-other]'); o.hidden = e.target.value !== 'Other'; if (!o.hidden) o.querySelector('input').focus(); }
  if (act === 'reminders') busy(e.target, async () => {
    const { error } = await sb.from('profiles').update({ reminder_opt_in: e.target.checked }).eq('id', S.session.user.id);
    if (error) { e.target.checked = !e.target.checked; throw error; }
    S.profile.reminder_opt_in = e.target.checked;
    toast(e.target.checked ? 'You\'ll get a reminder on the 1st of each month.' : 'Monthly reminders are off.');
  });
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
      const file = d.get('image');
      const blob = isPro() && file?.size ? await shrinkImage(file) : null; // before saving, so a bad file changes nothing
      const r = id
        ? await sb.from('goals').update(row).eq('id', id)
        : await sb.from('goals').insert({ ...row, sort_order: Math.max(-1, ...S.goals.map((g) => g.sort_order)) + 1 }).select('id').single();
      if (r.error) throw r.error;
      const gid = id || r.data.id;
      const old = S.goals.find((g) => g.id === gid)?.image_path;
      if (blob) {
        const path = `${S.profile.id}/${gid}-${Date.now()}.jpg`;
        const up = await sb.storage.from(PICS).upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const { error } = await sb.from('goals').update({ image_path: path }).eq('id', gid);
        if (error) throw error;
        if (old) await sb.storage.from(PICS).remove([old]);
      } else if (old && d.get('remove_image')) {
        const { error } = await sb.from('goals').update({ image_path: null }).eq('id', gid);
        if (error) throw error;
        await sb.storage.from(PICS).remove([old]);
      }
      S.ui.editing = null; await loadAll(); route();
    },
    buy: async () => {
      const price = num(d.get('price'));
      if (price == null || price < 0) return toast('Enter what you paid as a number.', true);
      const { error } = await sb.from('goals').update({ bought_on: d.get('date'), bought_price: price }).eq('id', id);
      if (error) throw error;
      S.ui.buying = null; await loadAll(); toast('Congratulations! Goal reached.'); route();
    },
    settings: () => saveSettings(f),
    affiliate: async () => {
      const email = String(d.get('email') || '').trim();
      const name = String(d.get('name') || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Enter your PayPal email address.', true);
      if (name.length < 2) return toast('Enter your full name.', true);
      const joined = !!S.aff;
      const { error } = await sb.rpc('join_affiliates', { p_name: name, p_email: email, p_country: String(d.get('country')) });
      if (error) throw error;
      await loadAll(); toast(joined ? 'Details saved.' : 'You\'re in! Here\'s your link.'); route();
    },
    deal: async () => {
      const amount = num(d.get('amount'));
      if (amount == null || amount < 0) return toast('Enter the amount as a number.', true);
      const brand = String(d.get('brand') || '').trim();
      if (!brand) return toast('Enter the brand name.', true);
      const row = { brand, amount, agreed_on: d.get('agreed') || today(), due_on: d.get('due') || null, note: String(d.get('note') || '').trim() || null };
      if (id) row.paid_on = d.get('paid') || null;
      const r = id ? await sb.from('deals').update(row).eq('id', id) : await sb.from('deals').insert(row);
      if (r.error) throw r.error;
      S.ui.editing = null; await loadAll(); toast(id ? 'Deal saved.' : 'Deal added.'); route();
    },
    'deal-paid': async () => {
      const deal = S.deals.find((x) => x.id === id);
      const paid = d.get('paid') || today();
      let streamId = d.get('stream') || null;
      if (streamId === 'new') {
        const r = await sb.from('streams').insert({ name: NEW_DEAL_STREAM, sort_order: S.streams.length }).select().single();
        if (r.error) throw r.error;
        streamId = r.data.id;
      }
      const { error } = await sb.from('deals').update({ paid_on: paid, stream_id: streamId, in_income: false }).eq('id', id);
      if (error) throw error;
      await loadAll();
      let msg = 'Marked as paid.';
      if (streamId) {
        const res = await addDealIncome({ ...deal, paid_on: paid }, streamId);
        msg = res.now ? `Marked as paid and added to your ${monthName(res.key)} income.` : `Marked as paid. It will be filled in when you log ${monthName(res.key)}.`;
        await loadAll();
      }
      S.ui.editing = null; toast(msg); route();
    },
    feedback: async () => {
      const message = String(d.get('message') || '').trim();
      if (!message) return toast('Type your message first.', true);
      const { error } = await sb.functions.invoke('feedback', { body: { kind: d.get('kind') || 'idea', message } });
      if (error) return toast('Sorry, that didn\'t send. Please try again in a minute.', true);
      S.ui.feedbackSent = true; go('#/feedback');
    },
    yearly: async () => {
      const target = num(d.get('target'));
      if (target == null || target <= 0) return toast('Enter your yearly goal as a number.', true);
      const { error } = await sb.from('profiles').update({ goal_mode: 'yearly', yearly_target: target }).eq('id', S.session.user.id);
      if (error) throw error;
      await loadAll(); toast('Yearly goal saved.'); route();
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
// Sign-in page: a carousel of screenshots with demo data.
const SHOWCASE = [
  ['Your growth on every platform', 'Followers, views and posts for all your accounts, month after month.'],
  ['Know what you really earn', 'Income by stream, with your tax money set aside before anything else.'],
  ['Watch your goals fill up', 'Your after-tax income fills the things you\'re saving for, one by one.'],
  ['Never lose track of a brand deal', 'See who still owes you and what\'s overdue. Paid deals go straight into your income.', true],
  ['Share your month and your year', 'Ready-made pictures for Instagram and TikTok, plus a Year in Review carousel.', true],
];
function initShowcase() {
  const box = $('showcase');
  if (!box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const imgs = [...box.querySelectorAll('.show-slide')];
  const dots = $('show-dots');
  dots.innerHTML = SHOWCASE.map((c, i) => `<button type="button" aria-label="Picture ${i + 1}: ${esc(c[0])}"></button>`).join('');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0, timer = null, paused = false;
  const go = (i) => {
    at = (i + imgs.length) % imgs.length;
    imgs.forEach((im, k) => im.classList.toggle('on', k === at));
    [...dots.children].forEach((d, k) => d.setAttribute('aria-current', String(k === at)));
    const [title, text, pro] = SHOWCASE[at];
    $('show-title').innerHTML = `${esc(title)}${pro ? '<span class="pill">Pro</span>' : ''}`;
    $('show-text').textContent = text;
  };
  const tick = () => { clearInterval(timer); if (!still) timer = setInterval(() => { if (!paused && !document.hidden && !$('v-signin').hidden) go(at + 1); }, 5000); };
  const user = (i) => { go(i); tick(); };
  $('show-prev').onclick = () => user(at - 1);
  $('show-next').onclick = () => user(at + 1);
  dots.onclick = (e) => { const b = e.target.closest('button'); if (b) user([...dots.children].indexOf(b)); };
  box.onmouseenter = () => { paused = true; };
  box.onmouseleave = () => { paused = false; };
  box.addEventListener('focusin', () => { paused = true; });
  box.addEventListener('focusout', () => { paused = false; });
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') user(at - 1); if (e.key === 'ArrowRight') user(at + 1); });
  let x0 = null;
  const area = $('show-imgs');
  area.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  area.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) user(at + (dx < 0 ? 1 : -1)); });
  go(0); tick();
}

async function start() {
  $('year').textContent = new Date().getFullYear();
  initShowcase();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return show('v-setup');
  sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const confirmingDelete = new URLSearchParams(location.search).get('confirm') === 'delete';
  const unsubscribe = new URLSearchParams(location.search).get('unsubscribe');
  if (unsubscribe) return turnOffReminders(unsubscribe);
  rememberReferral();

  // Someone who is signed in on this device never sees the sign-in page while the app
  // opens. With a bad connection Supabase first reports "no session" although the saved
  // one is still good; it keeps trying and reports the session once it gets through.
  const savedLogin = () => !!localStorage.getItem(sb.auth.storageKey);
  if (savedLogin()) { $('main').innerHTML = '<p class="loading">Loading…</p>'; show('v-app'); }

  sb.auth.onAuthStateChange((event, session) => {
    setTimeout(async () => {
      if (!session && event === 'INITIAL_SESSION' && savedLogin()) {
        $('main').innerHTML = '<p class="loading">Can\'t connect right now. You\'re still signed in.<br><br><button class="btn" type="button" onclick="location.reload()">Try again</button></p>';
        show('v-app');
        return;
      }
      const was = S.session?.user?.id;
      S.session = session;
      if (session) localStorage.setItem('gig-has-account', '1');
      if (!session) {
        S.profile = null; S.ui = { showAchieved: false, editing: null, buying: null };
        if (location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname + location.search);
        if ($('v-message').hidden) show('v-signin');
        return;
      }
      if (confirmingDelete) return showDeleteConfirm();
      if (was === session.user.id && S.profile) return;
      $('main').innerHTML = '<p class="loading">Loading…</p>';
      show('v-app');
      try { await claimReferral(); await loadAll(); route(); } catch (e) {
        console.error(e);
        $('main').innerHTML = '<p class="loading">Couldn\'t load your data. Please reload the page.</p>';
      }
    }, 0);
  });

  // Create account and Sign in are the same email link; only the wording differs.
  const AUTH = {
    signup: { title: 'Create your free account', sub: 'Enter your email and we\'ll send you a link to get started. No password needed.', btn: 'Create my free account', agree: 'By creating an account', sw: 'Already have an account? <a href="#" data-mode="signin">Sign in</a>', sent: 'finish creating your account' },
    signin: { title: 'Welcome back', sub: 'Enter your email and we\'ll send you a login link. No password needed.', btn: 'Email me a login link', agree: 'By signing in', sw: 'New here? <a href="#" data-mode="signup">Create a free account</a>', sent: 'sign in' },
  };
  let mode;
  const setMode = (m) => {
    mode = m;
    const t = AUTH[m];
    $('auth-title').textContent = t.title; $('auth-sub').textContent = t.sub; $('auth-btn').textContent = t.btn;
    $('auth-agree').textContent = t.agree; $('auth-switch').innerHTML = t.sw;
    $('optin-row').hidden = m !== 'signup';
    for (const k of ['signup', 'signin']) { $(`tab-${k}`).setAttribute('aria-selected', String(k === m)); $(`tab-${k}`).classList.toggle('on', k === m); }
    $('m-signin').textContent = '';
  };
  setMode(localStorage.getItem('gig-has-account') ? 'signin' : 'signup');
  $('v-signin').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) { e.preventDefault(); setMode(b.dataset.mode); $('email').focus(); }
  });

  $('f-signin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('[type=submit]'); btn.disabled = true;
    $('m-signin').className = 'msg'; $('m-signin').textContent = 'Sending…';
    const email = $('email').value.trim();
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname, data: { marketing_opt_in: mode === 'signup' && $('optin').checked } },
    });
    btn.disabled = false;
    if (error) {
      $('m-signin').className = 'msg bad';
      $('m-signin').textContent = error.status === 429 ? 'Too many requests. Please wait a minute and try again.' : 'Something went wrong sending the link. Please try again.';
      return;
    }
    $('m-signin').textContent = '';
    $('sent-to').textContent = email;
    $('sent-what').textContent = AUTH[mode].sent;
    show('v-sent');
  });
  $('b-back').addEventListener('click', () => show('v-signin'));
  renderGetApp();

  // The 6-digit code from the email: signs in right here (the home-screen app on
  // iPhone can't receive the email link, which opens Safari instead).
  $('f-code').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('[type=submit]'); btn.disabled = true;
    const token = $('otp').value.replace(/\D/g, '');
    $('m-code').className = 'msg'; $('m-code').textContent = 'Checking…';
    const { error } = await sb.auth.verifyOtp({ email: $('sent-to').textContent, token, type: 'email' });
    btn.disabled = false;
    if (error) {
      $('m-code').className = 'msg bad';
      $('m-code').textContent = error.status === 429 ? 'Too many tries. Please wait a minute.' : 'That code didn\'t work. Check it, or ask for a new email.';
      return;
    }
    $('m-code').textContent = ''; $('otp').value = '';
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
