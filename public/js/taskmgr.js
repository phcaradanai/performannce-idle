// The Task Manager: the Almanac's first tab, opened by clicking a place in the kingdom.
//  * the five places are parts of the machine: windmill = processor, forge = graphics card, granary = memory,
//    mine = disk, castle = the whole system (network, running programs, free space)
//  * a place shows its live reading, the last half hour, and the apps behind it; an app shows its processes and the
//    next useful actions: switch to it, pin it as a house, find it in the village, or open it in the HR Center
//  * what the PC does not tell us is said plainly (per-app network, graphics per app on some systems, ...)
//  * data is real only when the companion server is reading this PC; otherwise it is labelled Simulated and offers no action
import { t as tr } from './i18n.js';
import { tele } from './telemetry.js';
import { roster, ARCH, setRosterPace, hrFetch, rosterIsLive } from './roster.js';
import { vitalTier } from './vitals.js';
import { spotlight } from './crew.js';
import { isPinned, pin, unpin, pinsFull, MAX_PINS, onPins } from './pins.js';
import './taskmgr-text.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
export const PLACES = ['cpu', 'gpu', 'ram', 'disk', 'sys'];
const st = { place: null, app: null, msg: '', html: '', at: 0, host: null, hooks: {}, busy: false };

// ------------------------------------------------------------------ formatting
const fmtMB = (n) => (n >= 1024 ? (n / 1024).toFixed(1) + ' GB' : Math.round(n) + ' MB');
const fmtPct = (v) => (v >= 10 ? Math.round(v) : v.toFixed(1)) + '%';
const pc = (f) => Math.round(Math.max(0, Math.min(1, f)) * 100) + '%';
function fmtRate(b) {
  if (!(b > 0)) return '0 KB/s';
  if (b >= 1048576) return (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB/s';
  return Math.max(1, Math.round(b / 1024)) + ' KB/s';
}
const gname = (g) => (g.simKey ? tr(g.simKey) : g.key === '*system' ? tr('hr.windows') : g.key === '*security' ? tr('hr.security') : g.app);
const live = () => tele.mode === 'live';
const helper = () => live() && rosterIsLive();

// ------------------------------------------------------------------ the readings behind each place
// Returns { ok, simulated, pct (0..1 or null), big, tier, facts: [[label, value]] }. `ok` is false when this PC does not report it.
export function placeReading(p) {
  const r = tele.raw, sim = !live(), facts = [];
  if (p === 'cpu') {
    return { ok: true, sim, pct: r.cpu, big: pc(r.cpu), tier: vitalTier('cpu'), facts: [] };
  }
  if (p === 'gpu') {
    const ok = !!tele.avail.gpu;
    return { ok, sim, pct: ok ? r.gpu : null, big: ok ? pc(r.gpu) : tr('tm.na'), tier: vitalTier('gpu'), facts };
  }
  if (p === 'ram') {
    const tot = tele.ramGB || 16, used = r.ram * tot;
    facts.push([tr('tm.mem.used'), tr('tm.mem.of', { a: used.toFixed(1) + ' GB', b: Math.round(tot) + ' GB' })]);
    return { ok: true, sim, pct: r.ram, big: pc(r.ram), tier: vitalTier('ram'), facts };
  }
  if (p === 'disk') {
    const ok = !!tele.avail.disk;
    if (ok) { facts.push([tr('tm.disk.busy'), pc(r.disk)], [tr('tm.disk.speed'), fmtRate(tele.diskBps)]); }
    if (tele.diskFree) facts.push([tr('tm.disk.free'), tr('tm.free', { a: Math.round(tele.diskFree[1]) + ' GB', d: tele.diskFree[2] })]);
    return { ok, sim, pct: ok ? r.disk : null, big: ok ? pc(r.disk) : tr('tm.na'), tier: vitalTier('disk'), facts };
  }
  // the castle: the whole machine
  const okNet = !!tele.avail.net, okProcs = !!tele.avail.procs;
  if (okNet) facts.push([tr('tm.net.speed'), fmtRate(tele.netBps)]);
  if (okProcs) facts.push([tr('tm.procs.count'), String(Math.round(r.procs))]);
  if (tele.diskFree) facts.push([tr('tm.disk.free'), tr('tm.free', { a: Math.round(tele.diskFree[1]) + ' GB', d: tele.diskFree[2] })]);
  return { ok: okNet || okProcs, sim, pct: null, big: okNet ? fmtRate(tele.netBps) : okProcs ? String(Math.round(r.procs)) : tr('tm.na'), tier: Math.max(vitalTier('net'), vitalTier('procs')), facts };
}

// ------------------------------------------------------------------ who is behind a place
const groupOfPid = (pid) => { const row = roster.rows.find((x) => x.pid === pid); return row ? roster.byKey.get(row.gkey) : null; };
function fromList(list, unit) {
  // [[name, value, pid?]]: a probe list, mapped onto the roster's apps by process id (names collide), then by name
  const rows = [];
  for (const e of list || []) {
    const [name, val, pid] = e;
    const g = (pid && helper() ? (pid <= 4 ? roster.byKey.get('*system') : groupOfPid(pid)) : null) || (helper() ? roster.byKey.get(String(name).toLowerCase()) : null);
    const key = g ? g.key : String(name).toLowerCase();
    const at = rows.find((x) => x.key === key);
    if (at) { at.val += val; continue; }
    rows.push({ key, name: g ? gname(g) : String(name), val, g, unit });
  }
  return rows.sort((a, b) => b.val - a.val);
}
function contributors(p) {
  const out = { rows: [], missing: [] };
  if (!live()) { out.missing.push(tr('tm.miss.sim')); return out; }
  const have = helper();
  const byCpu = () => {
    if (have) return roster.groups.filter((g) => g.cpu >= 0.1).sort((a, b) => b.cpu - a.cpu).slice(0, 8).map((g) => ({ key: g.key, name: gname(g), val: g.cpu, g, unit: 'pct' }));
    return (tele.top && tele.top.cpu || []).map(([n, v]) => ({ key: String(n).toLowerCase(), name: String(n), val: v, g: null, unit: 'pct' }));
  };
  if (p === 'cpu') { out.rows = byCpu(); if (!have && !out.rows.length) out.missing.push(tr('tm.miss.noHelper')); }
  else if (p === 'ram') {
    if (have) out.rows = roster.groups.filter((g) => g.mem >= 30).sort((a, b) => b.mem - a.mem).slice(0, 8).map((g) => ({ key: g.key, name: gname(g), val: g.mem, g, unit: 'mb' }));
    else if (tele.top && tele.top.ram) out.rows = tele.top.ram.map(([n, v]) => ({ key: String(n).toLowerCase(), name: String(n), val: v, g: null, unit: 'mb' }));
    else out.missing.push(tr('tm.miss.noHelper'));
  } else if (p === 'gpu') {
    if (!tele.avail.gpu) out.missing.push(tr('tm.miss.gpu'));
    else {
      const l = tele.top && (tele.top.gpuList || (tele.top.gpu ? [[tele.top.gpu[0], tele.top.gpu[1]]] : null));
      out.rows = fromList((l || []).filter((e) => e[1] >= 1), 'pct');
      if (!out.rows.length && tele.raw.gpu >= 0.05) out.missing.push(tr('tm.miss.gpuApps'));
    }
  } else if (p === 'disk') {
    if (!tele.avail.disk) out.missing.push(tr('tm.miss.disk'));
    else {
      out.rows = fromList(((tele.top && tele.top.ioList) || []).filter((e) => e[1] >= 20000), 'bps');
      if (!out.rows.length && tele.diskBps >= 1048576) out.missing.push(tr('tm.miss.diskApps'));
    }
  } else if (p === 'sys') {
    out.rows = byCpu().slice(0, 5);
    out.missing.push(tr('tm.miss.net'));
  }
  if (p === 'cpu' || p === 'ram') for (const r of out.rows) r.n = r.g ? r.g.n : 0;
  const top = Math.max(1e-9, ...out.rows.map((r) => r.val));
  for (const r of out.rows) {
    r.frac = Math.min(1, r.val / top);
    r.text = r.unit === 'mb' ? fmtMB(r.val) : r.unit === 'bps' ? fmtRate(r.val) : fmtPct(r.val);
  }
  return out;
}
const topOf = (p) => contributors(p).rows[0] || null;

// ------------------------------------------------------------------ pieces of markup
// the last half hour, one sample every 5 s while the page is open (null where the PC did not report the reading)
const HIST_N = 360, hist = { cpu: [], gpu: [], ram: [], disk: [], net: [] };
function sampleHistory() {
  if (document.hidden) return;
  const l = live(), r = tele.raw;
  const v = { cpu: r.cpu, gpu: tele.avail.gpu ? r.gpu : null, ram: r.ram, disk: tele.avail.disk ? r.disk : null, net: tele.avail.net ? r.net : null };
  for (const k in hist) { hist[k].push(l ? v[k] : null); if (hist[k].length > HIST_N) hist[k].shift(); }
}
setInterval(sampleHistory, 5000);
sampleHistory();
function spark(k) {
  const a = hist[k] || [];
  if (a.filter((v) => v != null).length < 2) return `<p class="scen">${esc(tr('tm.historyWait'))}</p>`;
  const W = 240, Hh = 38, n = a.length;
  let d = '', pen = false;
  a.forEach((v, i) => {
    if (v == null) { pen = false; return; }
    const x = W - ((n - 1 - i) / (HIST_N - 1)) * W, y = Hh - 2 - Math.max(0, Math.min(1, v)) * (Hh - 4);
    d += (pen ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); pen = true;
  });
  return `<svg class="tm-spark" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="${esc(tr('tm.history'))}"><path d="${d}"/></svg>`;
}
const tierChip = (t) => `<span class="tm-tier t${t}">${esc(tr('tm.tier.' + t))}</span>`;
const sourceChip = () => {
  const l = live();
  return `<span class="hr-chip ${l ? 'live' : 'sim'}">${esc(l ? tr('tm.live') : tr('tm.sim'))}</span>`;
};

function overview() {
  return `<div class="tm-grid">` + PLACES.map((p) => {
    const rd = placeReading(p), top = rd.ok && live() ? topOf(p) : null;
    const sub = !rd.ok ? esc(tr('tm.na.why')) : top ? esc(tr('tm.top', { name: top.name })) : (live() ? esc(tr('tm.nothing')) : esc(tr('tm.sim')));
    return `<button class="tm-place t${rd.ok ? rd.tier : 0}" data-tm="place" data-v="${p}" aria-label="${esc(tr('tm.' + p + '.place') + ' · ' + tr('tm.' + p + '.name') + ' ' + rd.big)}">
      <span class="pl">${esc(tr('tm.' + p + '.place'))}<small>${esc(tr('tm.' + p + '.name'))}</small></span>
      <span class="big">${esc(rd.big)}</span>
      <span class="bar"><b style="width:${rd.pct == null ? 0 : Math.round(rd.pct * 100)}%"></b></span>
      <span class="who">${rd.ok ? tierChip(rd.tier) : ''} <em>${sub}</em></span></button>`;
  }).join('') + '</div>';
}

function whoList(p, c) {
  if (!c.rows.length) return `<p class="scen">${esc(live() ? tr('tm.noneUsing') : '')}</p>`;
  return `<div class="tm-list">` + c.rows.map((r) => `<button class="tm-row ${st.app === r.key ? 'on' : ''}" data-tm="app" data-key="${esc(r.key)}" aria-pressed="${st.app === r.key}">
    <span class="nm"><b>${esc(r.name)}</b>${r.n > 1 ? ` <small>×${r.n}</small>` : ''}${isPinned(r.key) ? ' <i class="pn" title="' + esc(tr('tm.app.pinned')) + '">⌂</i>' : ''}</span>
    <span class="bar"><b style="width:${Math.round(r.frac * 100)}%"></b></span><span class="num">${esc(r.text)}</span></button>`).join('') + '</div>';
}

function appDetail(p, c) {
  const key = st.app;
  const row = c.rows.find((r) => r.key === key) || null;
  const g = roster.byKey.get(key) || null;
  if (!g && !row) return `<p class="scen">${esc(tr('tm.app.gone'))}</p>`;
  const name = g ? gname(g) : row.name;
  const real = helper() && g && !g.sim;
  const pinned = isPinned(key);
  const stats = [];
  if (g && !g.sim) {
    stats.push([tr('tm.app.cpu'), fmtPct(g.cpu)], [tr('tm.app.ram'), fmtMB(g.mem)]);
    if (p === 'gpu' && row) stats.push([tr('tm.app.gpu'), row.text]);
    if (p === 'disk' && row) stats.push([tr('tm.app.io'), row.text]);
    stats.push([tr('tm.app.procs'), String(g.n)]);
  } else if (row) stats.push([tr(p === 'ram' ? 'tm.app.ram' : p === 'gpu' ? 'tm.app.gpu' : p === 'disk' ? 'tm.app.io' : 'tm.app.cpu'), row.text]);
  const sortBy = p === 'ram' ? (a, b) => b.mem - a.mem : (a, b) => b.cpu - a.cpu || b.mem - a.mem;
  const procs = real ? g.rows.slice().sort(sortBy).slice(0, 5) : [];
  const arch = g && ARCH[g.arch] ? tr('arch.' + g.arch) : '';
  const canSwitch = real && !st.busy;
  const acts = [
    `<button class="act" data-tm="switch" ${canSwitch ? '' : 'disabled'}><div><b>${esc(tr('tm.act.switch'))}</b><span class="d">${esc(tr('tm.act.switch.d'))}</span></div></button>`,
    pinned
      ? `<button class="act" data-tm="unpin"><div><b>${esc(tr('tm.act.unpin'))}</b><span class="d">${esc(tr('tm.act.unpin.d'))}</span></div></button>`
      : `<button class="act" data-tm="pin" ${real && !pinsFull() ? '' : 'disabled'}><div><b>${esc(tr('tm.act.pin'))}</b><span class="d">${esc(real ? (pinsFull() ? tr('tm.pin.full', { n: MAX_PINS }) : tr('tm.act.pin.d')) : tr('tm.pin.simNote'))}</span></div></button>`,
    `<button class="act" data-tm="find" ${g ? '' : 'disabled'}><div><b>${esc(tr('tm.act.find'))}</b></div></button>`,
    `<button class="act" data-tm="hr" ${g ? '' : 'disabled'}><div><b>${esc(tr('tm.act.hr'))}</b><span class="d">${esc(tr('tm.act.hr.d'))}</span></div></button>`,
  ].join('');
  return `<div class="tm-app"><button class="mini tm-backapp" data-tm="appBack">‹ ${esc(tr('tm.app.back'))}</button>
    <h3>${esc(name)}${pinned ? ' <i class="pn">⌂</i>' : ''}</h3><div class="sub">${esc(arch)}</div>
    <div class="hr-stats">${stats.map(([k, v]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>
    ${pinned ? `<p class="scen">${esc(tr('tm.app.pinned'))}</p>` : ''}
    <div class="acts">${acts}</div>
    <p class="scen tm-msg" id="tmMsg" role="status" aria-live="polite">${esc(st.msg)}</p>
    ${procs.length ? `<div class="sec">${esc(tr('tm.app.topProcs'))}</div>` + procs.map((r) => `<div class="hr-proc"><div class="l1"><b>${esc(r.name)}</b> <small>PID ${r.pid}${r.win ? ' · ▣' : ''}</small></div>
      <div class="nums"><span>${fmtPct(r.cpu)}</span><span>${fmtMB(r.mem || r.ws)}</span><span>${r.threads} ${esc(tr('hr.col.threads').toLowerCase())}</span></div></div>`).join('') : ''}
    ${p === 'disk' || p === 'gpu' ? '' : ''}</div>`;
}

function placePanel(p) {
  const rd = placeReading(p), c = contributors(p);
  const cores = p === 'cpu' && tele.cores.length
    ? `<div class="sec">${esc(tr('tm.cores'))} <small class="cnt">${esc(tr('tm.cores.n', { n: tele.cores.length }))}</small></div><div class="tm-cores">${tele.cores.map((v) => `<i style="height:${Math.max(3, Math.round(v * 100))}%" class="${v > 0.85 ? 'hot' : ''}"></i>`).join('')}</div>` : '';
  const facts = rd.facts.length ? `<div class="tm-facts">${rd.facts.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : '';
  const missing = c.missing.length ? `<div class="tm-miss"><div class="sec">${esc(tr('tm.miss.title'))}</div>${c.missing.map((m) => `<p class="scen">${esc(m)}</p>`).join('')}</div>` : '';
  const who = tr(p === 'sys' ? 'tm.sys.apps' : 'tm.who.' + p);
  const io = p === 'disk' && c.rows.length ? `<p class="scen">${esc(tr('tm.io.note'))}</p>` : '';
  const hist = ['cpu', 'gpu', 'ram', 'disk'].includes(p) ? p : p === 'sys' ? 'net' : null;
  const sel = st.app && (c.rows.some((r) => r.key === st.app) || roster.byKey.get(st.app));
  return `<div class="tm-top"><button class="mini" data-tm="back">‹ ${esc(tr('tm.back'))}</button><h3>${esc(tr('tm.' + p + '.place'))} · ${esc(tr('tm.' + p + '.name'))}</h3></div>
    <p class="scen">${esc(tr('tm.' + p + '.what'))}</p>
    <div class="tm-read t${rd.ok ? rd.tier : 0}"><span class="big">${esc(rd.big)}</span>${rd.ok ? tierChip(rd.tier) : `<span class="scen">${esc(tr('tm.na.why'))}</span>`}</div>
    ${facts}
    ${hist ? `<div class="sec">${esc(tr('tm.history'))}</div>${spark(hist)}` : ''}
    ${cores}
    <div class="tm-main ${sel ? 'has-app' : ''}">
      <div class="tm-left"><div class="sec">${esc(who)}</div><p class="scen">${esc(tr('tm.who.hint'))}</p>${whoList(p, c)}${io}${missing}</div>
      <div class="tm-right" aria-live="polite">${sel ? appDetail(p, c) : ''}</div>
    </div>
    ${st.hooks.legacy ? `<div class="tm-legacy"><button class="mini" data-tm="ledger">${esc(tr('tm.act.ledger'))}</button></div>` : ''}`;
}

// ------------------------------------------------------------------ shell
export function tasksPane() {
  return `<div class="wide hr-wrap tm-wrap"><div class="hr-head"><h2 class="sec">${esc(tr('tm.title'))}</h2><span id="tmChip"></span></div>
    <p class="scen hr-info" id="tmInfo"></p><div id="tmBody"></div>
    <p class="scen hr-foot">${esc(tr('tm.privacy'))}</p></div>`;
}
export function wireTasks(pane, hooks) {
  st.host = pane; st.hooks = hooks || {}; st.html = '';
  pane.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm]');
    if (!b || b.disabled) return;
    const d = b.dataset.tm;
    if (d === 'place') openPlace(b.dataset.v);
    else if (d === 'back') { st.place = null; st.app = null; st.msg = ''; render(true); }
    else if (d === 'app') { st.app = b.dataset.key; st.msg = ''; render(true); }
    else if (d === 'appBack') { st.app = null; st.msg = ''; render(true); }
    else if (d === 'switch') doSwitch();
    else if (d === 'pin') doPin(true);
    else if (d === 'unpin') doPin(false);
    else if (d === 'find') { const g = roster.byKey.get(st.app); st.msg = g && spotlight(g.key) ? tr('hr.found') : tr('hr.notFound'); render(true); }
    else if (d === 'hr') st.hooks.openHR && st.hooks.openHR(st.app);
    else if (d === 'ledger') st.hooks.legacy && st.hooks.legacy(st.place);
  });
  onPins(() => { if (st.host && st.host.isConnected) render(true); });
}
// open a place (and optionally an app inside it); the Almanac shows the tab
export function openPlace(p, appKey = null) {
  st.place = PLACES.includes(p) ? p : null; st.app = appKey; st.msg = '';
  render(true);
  const pane = st.host && st.host.closest('.pane');
  if (pane) pane.scrollTop = 0;
}
export const tasksOpen = (open) => { if (open) setRosterPace(true); };
export const currentPlace = () => st.place;

export function updateTasks() { render(false); }
function render(force) {
  const body = $('tmBody');
  if (!body) return;
  const now = performance.now();
  if (!force && now - st.at < 900) return;
  st.at = now;
  const l = live(), chip = $('tmChip'), info = $('tmInfo');
  chip.innerHTML = sourceChip();
  info.textContent = !l ? tr('tm.simInfo') + (tele.wantLive && tele.liveStatus ? ' ' + tr('tm.simWhy', { s: tele.liveStatus }) : '') : (rosterIsLive() ? tr('tm.liveInfo') : tr('tm.noHelperInfo'));
  if (st.place && st.app && !roster.byKey.get(st.app) && !contributors(st.place).rows.some((r) => r.key === st.app)) st.app = null;
  const html = st.place ? placePanel(st.place) : overview();
  if (html === st.html) return;
  // patch the existing nodes in place instead of replacing them: a click, a hover or the keyboard focus is never lost to a refresh
  st.html = html;
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  morph(body, tpl.content);
}
function morph(dst, src) {
  const a = dst.childNodes, b = src.childNodes;
  for (let i = 0; i < b.length; i++) {
    const x = a[i], y = b[i];
    if (!x) { dst.appendChild(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { dst.replaceChild(y.cloneNode(true), x); continue; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    for (const at of Array.from(x.attributes)) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of Array.from(y.attributes)) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    morph(x, y);
  }
  while (dst.childNodes.length > b.length) dst.removeChild(dst.lastChild);
}

// ------------------------------------------------------------------ actions
// "Switch to app": bring the app's window forward. The answer is what really happened (focused, flashed, nowindow, ...), in words.
// Windows may refuse to move a window forward on its own; then the taskbar button flashes and we say so.
export async function switchToApp(key) {
  const g = roster.byKey.get(key);
  if (!g) return { status: 'gone', text: tr('tm.sw.gone', { app: '' }).trim() };
  const name = gname(g);
  if (!helper() || g.sim) return { status: 'sim', text: tr('tm.sw.sim') };
  const cands = g.rows.filter((r) => r.win).sort((a, b) => b.cpu - a.cpu || b.mem - a.mem).slice(0, 12).map((r) => ({ pid: r.pid, start: r.start, name: r.name }));
  if (!cands.length) return { status: 'nowindow', text: tr('tm.sw.nowindow', { app: name }) };
  let res = null;
  try {
    const r = await hrFetch('/api/hr/focus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targets: cands }) });
    res = r.ok ? (await r.json()).status : 'error';
  } catch (_) { res = 'error'; }
  return { status: res, text: tr(['focused', 'flashed', 'nowindow', 'gone', 'mismatch', 'denied'].includes(res) ? 'tm.sw.' + res : 'tm.sw.error', { app: name }) };
}
async function doSwitch() {
  st.busy = true; st.msg = tr('tm.sw.busy'); render(true);
  const r = await switchToApp(st.app);
  st.busy = false; st.msg = r.text;
  render(true);
}
function doPin(on) {
  const g = roster.byKey.get(st.app);
  const key = st.app, name = g ? gname(g) : key;
  if (on) {
    if (!helper() || !g || g.sim) return;
    if (!pin(key, name)) { st.msg = tr('tm.pin.full', { n: MAX_PINS }); render(true); return; }
    st.msg = tr('tm.pin.done', { app: name });
  } else { unpin(key); st.msg = tr('tm.pin.gone', { app: name }); }
  render(true);
}
