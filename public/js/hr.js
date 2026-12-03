// The HR Center: the Almanac's living Task Manager.
//  * browse and search the apps (grouped) and their real processes, with CPU, memory and age
//  * every group is a villager: see their storybook file and find them in the village
//  * end a task only on purpose: verified identity, an in-page confirmation, a polite close first and
//    a separately confirmed force end second. Nothing is ever ended automatically, and the server
//    recomputes what is protected on every request.
import { t as tr, nameOf } from './i18n.js';
import { roster, ARCH, ARCH_KEYS, hrFetch, setRosterPace, rosterIsLive, refreshNow, mood, hashOf, traitOf, rngOf } from './roster.js';
import { crewOf, spotlight } from './crew.js';
import { drawPerson } from './art.js';
import { tele } from './telemetry.js';
import { themeGen } from './util.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const st = { q: '', sort: 'cpu', arch: 'all', sel: null, shown: 0, sig: '', dlg: null, dlgAt: 0, host: null };
const SORTS = ['cpu', 'ram', 'name', 'count'];

// ------------------------------------------------------------------ formatting
const fmtMB = (n) => (n >= 1024 ? (n / 1024).toFixed(1) + ' GB' : Math.round(n) + ' MB');
const fmtPct = (v) => (v >= 10 ? Math.round(v) : v.toFixed(1)) + '%';
const startMs = (ft) => { try { return Number(BigInt(ft) / 10000n) - 11644473600000; } catch (_) { return 0; } };
function ago(ft) {
  const ms = Date.now() - startMs(ft);
  if (!ft || ft === '0' || ms < 0) return '';
  const m = Math.floor(ms / 60000);
  if (m < 1) return tr('hr.started.s');
  if (m < 90) return tr('hr.ago.m', { n: m });
  const h = Math.floor(m / 60);
  if (h < 48) return tr('hr.ago.h', { n: h });
  return tr('hr.ago.d', { n: Math.floor(h / 24) });
}
const shortPath = (p) => (!p ? '' : p.length > 58 ? p.slice(0, 22) + '…' + p.slice(-34) : p);
const groupName = (g) => (g.simKey ? tr(g.simKey) : g.key === '*system' ? tr('hr.windows') : g.key === '*security' ? tr('hr.security') : g.app);
const lockText = (r) => tr('hr.lock.' + (['system', 'shell', 'security', 'self', 'foreign', 'admin'].includes(r) ? r : 'system'));

// ------------------------------------------------------------------ portraits (the real art, drawn once per app)
const faces = new Map();
function face(g) {
  const key = g.key + '|' + g.arch + '|' + themeGen;
  let u = faces.get(key);
  if (u) return u;
  const c = document.createElement('canvas'); c.width = 64; c.height = 76;
  const x = c.getContext('2d');
  const live = crewOf(g.key);
  const A = ARCH[g.arch], r = rngOf(g.key);
  const SK = ['#f0c8a8', '#d9a582', '#b98066', '#e8b896', '#9c6b55'], HR = ['#6b4a3a', '#3e3040', '#c9925a', '#e0c08a', '#8a5a44', '#b7b1ad'];
  const p = live ? { ...live, x: 0, z: 0, moving: false, action: null, mood: null, hit: 0, station: null, path: null }
    : { role: 'townsfolk', skin: SK[(r() * 5) | 0], hair: HR[(r() * 6) | 0], hat: A.hat, capc: A.capc, plume: A.plume, tool: A.tool, cloth: A.cloth, cloth2: A.cloth2, shield: A.shield, facing: 1, h: 1, seed: r() * 100, phase: 0, actT: 0 };
  p.facing = 1; p.moving = false; p.action = null; p.station = null; p.mood = null;
  drawPerson(x, 30, 72, 52, p, 1.5);
  u = c.toDataURL();
  faces.set(key, u);
  if (faces.size > 160) faces.delete(faces.keys().next().value);
  return u;
}

// ------------------------------------------------------------------ shell
export function hrPane() {
  const sorts = SORTS.map((k) => `<button data-hr="sort" data-v="${k}" aria-pressed="false">${tr('hr.sort.' + k)}</button>`).join('');
  return `<div class="wide hr-wrap"><div class="hr-head"><h2 class="sec">${tr('hr.title')} <small class="cnt" id="hrSum"></small></h2><span class="hr-chip" id="hrChip"></span></div>
  <p class="scen hr-info" id="hrInfo"></p>
  <div class="hr-tools">
    <label class="hr-search"><span class="sr">${tr('hr.searchLabel')}</span><input id="hrQ" type="search" autocomplete="off" spellcheck="false" maxlength="60" placeholder="${esc(tr('hr.search'))}"></label>
    <div class="seg" id="hrSort" role="group" aria-label="${esc(tr('hr.sort'))}">${sorts}</div>
  </div>
  <div class="hr-archs" id="hrArchs" role="group"></div>
  <div class="hr-main"><div class="hr-list" id="hrList"></div><div class="hr-detail" id="hrDetail" aria-live="polite"></div></div>
  <p class="scen hr-foot">${tr('hr.legend')}<br>${tr('hr.privacy')}</p></div>
  <div class="hr-dlg" id="hrDlg" hidden></div>`;
}
export function wireHR(pane) {
  st.host = pane;
  const q = $('hrQ');
  q.addEventListener('keydown', (e) => e.stopPropagation());
  q.addEventListener('input', () => { st.q = q.value.trim().toLowerCase(); st.sig = ''; renderList(); });
  q.value = st.q;
  pane.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hr]');
    if (!b || b.disabled) return;
    const d = b.dataset.hr;
    if (d === 'sort') { st.sort = b.dataset.v; st.sig = ''; renderList(); }
    else if (d === 'arch') { st.arch = b.dataset.v; st.sig = ''; renderList(); renderArchs(); }
    else if (d === 'sel') { selectGroup(b.dataset.key); }
    else if (d === 'find') findCitizen(b.dataset.key);
    else if (d === 'endapp') startEnd(groupTargets(roster.byKey.get(b.dataset.key)), groupName(roster.byKey.get(b.dataset.key) || {}), false);
    else if (d === 'endproc') { const g = roster.byKey.get(b.dataset.key), r = g && g.rows.find((x) => String(x.pid) === b.dataset.pid); if (r) startEnd([r], r.name + ' (PID ' + r.pid + ')', false); }
  });
  pane.addEventListener('keydown', (e) => { if (e.target.closest('.hr-row')) e.stopPropagation(); });
  st.sig = '';
  if (st.dlg) {   // a language change rebuilt the pane: an open confirmation comes back in the new language…
    renderDlg();
    // …and keeps the keyboard inside it (the new pane may not be attached yet, so the first focus() can be lost)
    requestAnimationFrame(() => { const dd = $('hrDlg'); if (st.dlg && dd && !dd.contains(document.activeElement)) dd.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); });
  }
}
export function hrSelect(key) { st.sel = key; st.sig = ''; st.arch = 'all'; st.q = ''; const q = $('hrQ'); if (q) q.value = ''; }
function selectGroup(key) {
  st.sel = key; st.sig = '';
  renderList(); renderDetail();
  $('hrDetail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ------------------------------------------------------------------ live update (called by the Almanac)
export function updateHR() {
  if (!st.host || !$('hrList')) return;
  const live = roster.live && tele.mode === 'live';
  const chip = $('hrChip');
  chip.className = 'hr-chip ' + (live ? 'live' : 'sim');
  chip.textContent = live ? tr('hr.live') : tr('hr.sim');
  $('hrInfo').innerHTML = live ? esc(tr('hr.liveInfo')) : (tele.mode === 'live' ? esc(tr('hr.noHelperInfo')) : esc(tr('hr.simInfo'))) + (tele.wantLive && tele.mode !== 'live' ? ' ' + esc(tr('hr.simWhy', { s: tele.liveStatus || '—' })) : '');
  if ((!st.sel || !roster.byKey.get(st.sel)) && roster.groups.length) st.sel = roster.groups.filter(matches).sort(SORT_FN[st.sort])[0]?.key || roster.groups[0].key;
  const sig = [roster.at, roster.groups.length, st.sort, st.arch, st.q, st.sel, live, tele.mode].join('|');
  if (sig === st.sig) return;
  st.sig = sig;
  $('hrSum').textContent = live ? tr('hr.summary', { n: roster.total, g: roster.groups.length }) : '';
  document.querySelectorAll('#hrSort [data-v]').forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.v === st.sort)));
  renderArchs(); renderList(); renderDetail();
}
function renderArchs() {
  const counts = {};
  for (const g of roster.groups) counts[g.arch] = (counts[g.arch] || 0) + 1;
  const chip = (k, label, n) => `<button class="mini ${st.arch === k ? 'on' : ''}" data-hr="arch" data-v="${k}" aria-pressed="${st.arch === k}">${esc(label)}${n != null ? ` <small>${n}</small>` : ''}</button>`;
  $('hrArchs').innerHTML = chip('all', tr('hr.all'), roster.groups.length) + ARCH_KEYS.filter((k) => counts[k]).map((k) => chip(k, tr('arch.' + k), counts[k])).join('');
}
function matches(g) {
  if (st.arch !== 'all' && g.arch !== st.arch) return false;
  if (!st.q) return true;
  const hay = groupName(g).toLowerCase() + ' ' + tr('arch.' + g.arch).toLowerCase();
  if (hay.includes(st.q)) return true;
  return g.rows.some((r) => r.name.toLowerCase().includes(st.q) || String(r.pid) === st.q);
}
const SORT_FN = { cpu: (a, b) => b.cpu - a.cpu || b.mem - a.mem, ram: (a, b) => b.mem - a.mem, name: (a, b) => groupName(a).localeCompare(groupName(b)), count: (a, b) => b.n - a.n || b.cpu - a.cpu };
function renderList() {
  const el = $('hrList');
  if (!el) return;
  const list = roster.groups.filter(matches).sort(SORT_FN[st.sort]);
  if (!roster.groups.length) { el.innerHTML = `<p class="scen">${esc(tr('hr.waiting'))}</p>`; return; }
  if (!list.length) { el.innerHTML = `<p class="scen">${esc(tr('hr.none'))}</p>`; return; }
  const top = Math.max(1, ...list.map((g) => g.cpu));
  const top_ = el.scrollTop;
  el.innerHTML = list.slice(0, 80).map((g) => {
    const crew = crewOf(g.key);
    return `<button class="hr-row ${st.sel === g.key ? 'on' : ''}" data-hr="sel" data-key="${esc(g.key)}" aria-pressed="${st.sel === g.key}">
      <img class="hr-face" alt="" src="${face(g)}" width="32" height="38">
      <span class="nm"><b>${esc(groupName(g))}</b>${g.n > 1 ? ` <small>×${g.n}</small>` : ''}${g.protAll && !g.sim ? ' <i class="lk" title="' + esc(tr('hr.locked')) + '">🔒</i>' : ''}<small class="pf">${esc(tr('arch.' + g.arch))}${crew ? '' : ''}</small></span>
      <span class="bar"><b style="width:${Math.min(100, (g.cpu / top) * 100).toFixed(0)}%"></b></span>
      <span class="num">${fmtPct(g.cpu)}</span><span class="num">${g.sim ? '' : fmtMB(g.mem)}</span></button>`;
  }).join('') + (list.length > 80 ? `<p class="scen">…${list.length - 80}</p>` : '');
  el.scrollTop = top_;
}

// ------------------------------------------------------------------ the citizen's file
const groupTargets = (g) => (g ? g.rows.filter((r) => !r.prot) : []);
function renderDetail() {
  const el = $('hrDetail');
  if (!el) return;
  const g = st.sel && roster.byKey.get(st.sel);
  if (!g) { el.innerHTML = `<p class="scen">${esc(tr('hr.waiting'))}</p>`; return; }
  const v = crewOf(g.key);
  const m = mood(g), j = ARCH[g.arch];
  const live = roster.live && !g.sim && tele.mode === 'live';
  const targets = groupTargets(g);
  const place = tr('hr.at.' + j.spot);
  const nm = v ? nameOf(v.ni) : nameOf(hashOf(g.key) % 997);
  el.innerHTML = `<div class="hr-sheet">
    <img class="hr-face big" alt="" src="${face(g)}" width="64" height="76">
    <div class="who"><h3>${esc(nm)}</h3>
      <div class="sub">${esc(tr('arch.' + g.arch))} · ${esc(groupName(g))}</div>
      <div class="kv"><span>${esc(tr('hr.workplace'))}</span><b>${esc(place)}</b></div>
      <div class="kv"><span>${esc(tr('hr.temper'))}</span><b>${esc(tr('trait.' + traitOf(g.key)))}</b></div>
      <div class="kv"><span>${esc(tr('hr.feeling'))}</span><b>${esc(tr('hr.mood.' + m))}</b></div></div></div>
    <p class="scen">${esc(tr('arch.' + g.arch + '.d'))}</p>
    <div class="hr-stats"><div><b>${fmtPct(g.cpu)}</b><span>CPU ${esc(tr('hr.cpuOf'))}</span></div>${g.sim ? '' : `<div><b>${fmtMB(g.mem)}</b><span>${esc(tr('hr.ramNote'))}</span></div><div><b>${g.n}</b><span>${esc(tr('hr.procs', { n: g.n }).replace(/^\d+\s*/, ''))}</span></div>`}</div>
    <div class="hr-acts">
      <button class="mini go" data-hr="find" data-key="${esc(g.key)}" ${v ? '' : 'disabled'}>${esc(tr('hr.find'))}</button>
      ${live ? `<button class="mini warn" data-hr="endapp" data-key="${esc(g.key)}" ${targets.length ? '' : 'disabled'}>${esc(tr('hr.endApp'))}</button>` : ''}
    </div>
    <p class="scen" id="hrFound"></p>
    ${live && g.protAll ? `<p class="note">🔒 ${esc(lockText(g.prot))}</p>` : ''}
    ${live ? procTable(g) : ''}`;
}
function procTable(g) {
  const rows = g.rows.slice(0, 30);
  return `<div class="hr-procs"><div class="sec">${esc(tr('hr.procs', { n: g.n }))}</div>` + rows.map((r) => `<div class="hr-proc ${r.prot ? 'lk' : ''}">
    <div class="l1"><b>${esc(r.name)}</b> <small>PID ${r.pid}${r.start ? ' · ' + esc(ago(r.start)) : ''}</small></div>
    <div class="l2">${esc(shortPath(r.path))}</div>
    <div class="nums"><span>${fmtPct(r.cpu)}</span><span>${fmtMB(r.mem || r.ws)}</span><span>${r.threads} ${esc(tr('hr.col.threads').toLowerCase())}</span></div>
    ${r.prot ? `<span class="lkx" title="${esc(lockText(r.prot))}">🔒 ${esc(tr('hr.locked'))}</span>` : `<button class="mini warn" data-hr="endproc" data-key="${esc(g.key)}" data-pid="${r.pid}">${esc(tr('hr.endProc'))}</button>`}
  </div>`).join('') + (g.rows.length > 30 ? `<p class="scen">${esc(tr('hr.confirm.more', { n: g.rows.length - 30 }))}</p>` : '') + '</div>';
}
function findCitizen(key) {
  const v = spotlight(key);
  const note = $('hrFound');
  if (note) note.textContent = v ? tr('hr.found') : tr('hr.notFound');
}

// ------------------------------------------------------------------ ending a task (always deliberate)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the control that opened the dialog, remembered by what it IS (the list re-renders under it), so Cancel can hand focus back
function openerSelector(el) {
  const b = el?.closest?.('[data-hr]');
  if (!b) return null;
  const at = (k) => (b.dataset[k] != null ? `[data-${k}="${CSS.escape(b.dataset[k])}"]` : '');
  return `[data-hr="${CSS.escape(b.dataset.hr)}"]${at('key')}${at('pid')}${at('v')}`;
}
function restoreFocus() {
  const host = st.host?.isConnected ? st.host : document;
  const el = (st.opener && host.querySelector(st.opener + ':not(:disabled)')) || host.querySelector('.hr-detail [data-hr]:not(:disabled)') || $('hrQ') || $('almanacBtn');
  el?.focus({ preventScroll: true });
}
function startEnd(targets, what, force) {
  if (!targets.length || !rosterIsLive()) return;
  if (!st.dlg) st.opener = openerSelector(document.activeElement);
  const anyWindow = targets.some((r) => r.win);
  st.dlg = { stage: 'confirm', mode: force || !anyWindow ? 'force' : 'close', targets: targets.slice(0, 64), what, res: null, text: '', noWindow: !anyWindow };
  st.dlgAt = performance.now();
  renderDlg();
}
let trapWired = false;
function renderDlg() {
  const d = $('hrDlg'), s = st.dlg;
  if (!d) return;
  const wrap = d.parentElement?.querySelector('.hr-wrap');
  if (wrap) wrap.inert = !!s;   // everything behind the dialog is out of reach of Tab, pointer and screen readers
  if (!s) { d.hidden = true; d.innerHTML = ''; return; }
  const list = s.targets.slice(0, 5).map((r) => `<li><b>${esc(r.name)}</b> <small>PID ${r.pid}${r.start ? ' · ' + esc(ago(r.start)) : ''}</small><span>${esc(shortPath(r.path))}</span></li>`).join('')
    + (s.targets.length > 5 ? `<li class="more">${esc(tr('hr.confirm.more', { n: s.targets.length - 5 }))}</li>` : '');
  const force = s.mode === 'force';
  let body = '', btns = '';
  if (s.stage === 'confirm') {
    body = `<p>${esc(force ? tr('hr.confirm.force') : tr('hr.confirm.close'))}</p>${s.noWindow && force ? `<p class="scen">${esc(tr('hr.confirm.noWindow'))}</p>` : ''}
      <p class="scen">${esc(tr('hr.confirm.targets', { n: s.targets.length }))}</p><ul class="hr-ids">${list}</ul>
      <p class="scen">${esc(tr('hr.confirm.checked'))} ${esc(tr('hr.confirm.never'))}</p>`;
    btns = `<button class="mini" data-d="cancel" id="hrCancel">${esc(tr('hr.cancel'))}</button><button class="mini ${force ? 'danger' : 'go'}" data-d="go" id="hrGo" disabled>${esc(force ? tr('hr.forceEnd') : tr('hr.askClose'))}</button>`;
  } else if (s.stage === 'sending') {
    body = `<p>${esc(s.text || '…')}</p><ul class="hr-ids">${list}</ul>`;
    btns = `<button class="mini" data-d="cancel" id="hrCancel">${esc(tr('hr.close'))}</button>`;
  } else {
    body = `<p>${esc(s.text)}</p><ul class="hr-ids">${list}</ul>`;
    btns = `<button class="mini" data-d="cancel" id="hrCancel">${esc(tr('hr.close'))}</button>` + (s.offerForce ? `<button class="mini danger" data-d="again" id="hrAgain">${esc(tr('hr.forceEnd') + '…')}</button>` : '');
  }
  const title = tr(force && s.stage === 'confirm' ? 'hr.confirm.titleForce' : 'hr.confirm.title', { what: s.what });
  d.hidden = false;
  d.innerHTML = `<div class="box" role="alertdialog" aria-modal="true" aria-labelledby="hrDlgT"><h3 id="hrDlgT">${esc(title)}</h3>${body}<div class="btns">${btns}</div></div>`;
  const cancel = $('hrCancel');
  cancel?.focus({ preventScroll: true });
  const go = $('hrGo');
  if (go) setTimeout(() => { if ($('hrGo') === go) go.disabled = false; }, 700);   // never a click straight through
  d.querySelector('.box').onkeydown = (e) => {
    e.stopPropagation();   // typing in the dialog must never reach the Almanac's shortcuts
    if (e.key === 'Escape') { e.preventDefault(); closeDlg(); }
    else if (e.key === 'Enter' && e.repeat) e.preventDefault();
    else if (e.key === 'Tab') {   // focus stays inside the dialog: Tab and Shift+Tab wrap around its buttons
      const f = [...d.querySelectorAll('button:not(:disabled)')];
      if (!f.length) { e.preventDefault(); return; }
      const i = f.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus({ preventScroll: true }); }
    }
  };
  if (!trapWired) {   // anything that still steals focus (a click on the backdrop edge, a late re-render) is pulled back in
    trapWired = true;   // one listener for the page: the Almanac (and this dialog's element) is rebuilt on a language change
    document.addEventListener('focusin', (e) => {
      const dd = $('hrDlg');
      if (st.dlg && dd && !dd.hidden && !dd.contains(e.target)) dd.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    });
  }
  d.onclick = (e) => {
    const b = e.target.closest('[data-d]');
    if (!b && e.target === d) { closeDlg(); return; }
    if (!b || b.disabled) return;
    if (b.dataset.d === 'cancel') closeDlg();
    else if (b.dataset.d === 'go') confirmEnd();
    else if (b.dataset.d === 'again') {
      // a second, separately confirmed step: force what is still running
      const left = s.targets.filter((r) => stillThere(r));
      if (!left.length) { closeDlg(); return; }
      startEnd(left, s.what, true);
    }
  };
}
function closeDlg(restore = true) { const had = !!st.dlg; st.dlg = null; renderDlg(); if (had && restore) restoreFocus(); }
// the same process (id, start time and name) is still in the latest live feed
const stillThere = (t) => roster.rows.some((r) => r.pid === t.pid && r.start === t.start && r.name === t.name);
async function confirmEnd() {
  const s = st.dlg;
  if (!s || s.stage !== 'confirm') return;
  // the feed must still be real, fresh and show the very same processes
  await refreshNow();
  if (!rosterIsLive() || !s.targets.every((t) => stillThere(t) && !roster.rows.find((r) => r.pid === t.pid && r.prot))) {
    s.stage = 'result'; s.text = tr('hr.confirm.stale'); renderDlg(); return;
  }
  s.stage = 'sending'; s.text = tr(s.mode === 'force' ? 'hr.forceEnd' : 'hr.askClose') + '…'; renderDlg();
  let res;
  try {
    const r = await hrFetch('/api/hr/end', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: s.mode, targets: s.targets.map((t) => ({ pid: t.pid, start: t.start, name: t.name })) }) });
    res = r.ok ? (await r.json()).results : r.status === 409 ? 'busy' : null;
  } catch (_) { res = null; }
  if (!st.dlg || st.dlg !== s) return;
  if (res === 'busy') { s.stage = 'result'; s.text = tr('hr.res.busy'); renderDlg(); return; }
  if (!res) { s.stage = 'result'; s.text = tr('hr.res.error'); renderDlg(); return; }
  const by = (k) => res.filter((x) => (x.status || '').startsWith(k));
  const closing = by('closing'), nowin = by('nowindow'), prot = by('protected'), ended = by('ended'), mism = by('mismatch'), den = by('denied');
  const lines = [];
  if (closing.length) lines.push(tr('hr.res.closing', { n: closing.length }));
  if (ended.length) lines.push(tr('hr.res.ended') + (s.targets.length > 1 ? ` (${ended.length})` : ''));
  if (nowin.length) lines.push(tr('hr.res.nowindow') + (s.targets.length > 1 ? ` (${nowin.length})` : ''));
  if (prot.length) lines.push(tr('hr.res.protected'));
  if (mism.length) lines.push(tr('hr.res.mismatch'));
  if (den.length) lines.push(tr('hr.res.denied'));
  if (by('gone').length) lines.push(tr('hr.res.gone'));
  if (by('pending').length) lines.push(tr('hr.res.pending'));
  s.text = lines.join(' ') || tr('hr.res.error');
  s.stage = 'sending'; renderDlg();
  // watch the feed: did they actually leave?
  for (let i = 0; i < 8 && st.dlg === s; i++) {
    await sleep(1200); await refreshNow();
    if (!s.targets.some(stillThere)) { s.stage = 'result'; s.text = tr('hr.res.done'); s.offerForce = false; st.sig = ''; renderDlg(); updateHR(); return; }
    if (s.mode === 'force' && i >= 2) break;
  }
  if (st.dlg !== s) return;
  s.stage = 'result';
  const left = s.targets.filter(stillThere);
  s.text = (s.mode === 'close' ? tr('hr.res.still') : tr('hr.res.pending')) + (left.length ? '' : '');
  s.offerForce = s.mode === 'close' && left.length > 0;
  st.sig = ''; renderDlg(); updateHR();
}
export function hrOpen(open) { setRosterPace(!!open); if (!open && st.dlg) closeDlg(false); }
