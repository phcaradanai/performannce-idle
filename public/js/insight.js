// Insight: what the kingdom knows about the machine, beyond the moment.
//  * the Ledger: one compact page per local calendar day (5-minute buckets of CPU, GPU,
//    RAM, disk and network, plus the kingdom's notable events). Only live readings are
//    recorded; time the app was closed or simulating stays a gap, never a zero.
//    It is kept apart from the kingdom save, so a new kingdom keeps the machine's history.
//  * recent: the last half hour at 30 s resolution, for the Lens sparklines.
//  * culprits: which real process is behind a load (information only, never a reward).
//  * heralds: rare, gentle notices about sustained CPU, memory pressure and low disk space.
import { tele } from './telemetry.js';
import { clamp } from './util.js';
import { t as tr, lang } from './i18n.js';

const B5 = 288;                       // five-minute buckets in a day
const CH = ['c', 'g', 'r', 'd', 'n'];  // cpu gpu ram disk net
const KEEP_DAYS = 8;
export const ledger = { v: 1, days: {} };
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const minuteNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const enc = (v) => Math.round(clamp(v) * 35).toString(36);
export const dec = (ch) => (ch === '.' || ch == null ? null : parseInt(ch, 36) / 35);
function day(k = dayKey()) {
  let d = ledger.days[k];
  if (!d) {
    d = ledger.days[k] = { upS: 0, peaks: {}, ev: [] };
    for (const c of CH) d[c] = '.'.repeat(B5);
    const keys = Object.keys(ledger.days).sort();
    while (keys.length > KEEP_DAYS) delete ledger.days[keys.shift()];
  }
  return d;
}
export const dayList = () => Object.keys(ledger.days).sort().reverse();

// ------------------------------------------------------------------ culprits
// The busiest real process for a resource, or null (simulator, or nothing notable).
export function culprit(res) {
  const tp = tele.mode === 'live' && tele.top;
  if (!tp) return null;
  if (res === 'cpu' && tp.cpu?.[0] && tp.cpu[0][1] >= 5) return { name: tp.cpu[0][0], txt: tp.cpu[0][1].toFixed(0) + '%' };
  if (res === 'gpu' && tp.gpu && tp.gpu[1] >= 5) return { name: tp.gpu[0], txt: tp.gpu[1].toFixed(0) + '%' };
  if (res === 'ram' && tp.ram?.[0]) return { name: tp.ram[0][0], txt: fmtMB(tp.ram[0][1]) };
  return null;
}
export const fmtMB = (mb) => (mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB');
// pressure kind (world.js) -> resource
export const KIND_RES = { brute: 'cpu', wyrm: 'gpu', wraith: 'ram', golem: 'disk' };

// ------------------------------------------------------------------ the kingdom's notable events of the day
export function note(kind, a = '', b = '') {
  const d = day();
  d.ev.push([minuteNow(), kind, a, b]);
  if (d.ev.length > 80) d.ev.splice(0, d.ev.length - 80);
}

// ------------------------------------------------------------------ sampling (once a second, frames or not)
export const recent = { cpu: [], gpu: [], ram: [], disk: [], net: [] };
const RK = ['cpu', 'gpu', 'ram', 'disk', 'net'];
let bucket = { key: '', i: -1, sum: [0, 0, 0, 0, 0], n: 0 };
let rec = { sum: [0, 0, 0, 0, 0], n: 0 };
function vals() { const r = tele.raw; return [r.cpu, tele.avail.gpu ? r.gpu : 0, r.ram, tele.avail.disk ? r.disk : 0, tele.avail.net ? r.net : 0]; }
function sampleSecond() {
  const live = tele.mode === 'live' && tele.liveAvailable;
  if (live) {
    const now = new Date(), k = dayKey(now), i = Math.floor((now.getHours() * 60 + now.getMinutes()) / 5);
    if (k !== bucket.key || i !== bucket.i) bucket = { key: k, i, sum: [0, 0, 0, 0, 0], n: 0 };
    const v = vals(), d = day(k);
    bucket.n++;
    CH.forEach((c, j) => { bucket.sum[j] += v[j]; d[c] = d[c].slice(0, i) + enc(bucket.sum[j] / bucket.n) + d[c].slice(i + 1); });
    d.upS++;
    // peaks from the ~10 s smoothed signal, with the process behind them
    for (const [res, val] of [['cpu', tele.slow.cpu], ['gpu', tele.slow.gpu], ['ram', tele.slow.ram]]) {
      if (res === 'gpu' && !tele.avail.gpu) continue;
      if (!d.peaks[res] || val > d.peaks[res][1] + 0.01) { const cu = culprit(res); d.peaks[res] = [now.getHours() * 60 + now.getMinutes(), +val.toFixed(3), cu ? cu.name : '']; }
    }
    rec.n++; v.forEach((x, j) => (rec.sum[j] += x));
    if (rec.n >= 30) { RK.forEach((r, j) => { recent[r].push(rec.sum[j] / rec.n); if (recent[r].length > 60) recent[r].shift(); }); rec = { sum: [0, 0, 0, 0, 0], n: 0 }; }
    heralds();
  } else bucket.n = 0;
}

// ------------------------------------------------------------------ heralds
const H = { cpuHot: 0, ramHot: 0, last: {} };
let heraldHook = () => {};
export function setHeraldHook(fn) { heraldHook = fn; }
export const heraldsOn = () => { try { return localStorage.getItem('coreDefender.heralds') !== '0'; } catch (_) { return true; } };
export function setHeralds(on) { try { localStorage.setItem('coreDefender.heralds', on ? '1' : '0'); } catch (_) {} }
function cooled(k, minutes) { const t = H.last[k] || 0; return Date.now() - t > minutes * 60000; }
function heralds() {
  const r = tele.raw;
  H.cpuHot = r.cpu > 0.85 ? H.cpuHot + 1 : r.cpu < 0.6 ? Math.max(0, H.cpuHot - 2) : H.cpuHot;
  H.ramHot = tele.slow.ram > 0.9 ? H.ramHot + 1 : tele.slow.ram < 0.85 ? 0 : H.ramHot;
  if (!heraldsOn()) return;
  if (H.cpuHot >= 120 && cooled('cpu', 30)) {
    H.last.cpu = Date.now(); H.cpuHot = 0;
    const cu = culprit('cpu');
    fire('cpu', tr('h.cpu'), cu ? tr('h.cpu.who', { name: cu.name, p: Math.round(tele.slow.cpu * 100) }) : tr('h.cpu.sub', { p: Math.round(tele.slow.cpu * 100) }), cu?.name);
  }
  if (H.ramHot >= 60 && cooled('ram', 45)) {
    H.last.ram = Date.now(); H.ramHot = 0;
    const cu = culprit('ram');
    fire('ram', tr('h.ram', { p: Math.round(tele.slow.ram * 100) }), cu ? tr('h.ram.who', { name: cu.name, m: cu.txt }) : '', cu?.name);
  }
  const df = tele.diskFree;
  if (df && df[0] < 10 && cooled('disk', 360)) {
    H.last.disk = Date.now();
    fire('disk', tr('h.disk', { drive: df[2], p: df[0].toFixed(0) }), tr('h.disk.sub', { gb: df[1].toFixed(0) }), df[2]);
  }
}
// for local testing from the console: (await import('/js/insight.js')).heraldTest()
export function heraldTest() { fire('cpu', tr('h.cpu'), tr('h.cpu.who', { name: 'python', p: 91 }), 'python'); }
function fire(type, text, sub, who) {
  note('herald', type, who || '');
  heraldHook(text, sub, type);
}

// ------------------------------------------------------------------ persistence (server file, local fallback)
let dirty = 0;
export async function loadLedger() {
  let d = null;
  try { d = await (await fetch('/api/ledger', { cache: 'no-store' })).json(); } catch (_) {}
  if (!d) { try { d = JSON.parse(localStorage.getItem('coreDefender.ledger') || 'null'); } catch (_) {} }
  if (d && d.v === 1 && d.days) Object.assign(ledger.days, d.days);
}
export function saveLedger(beacon = false) {
  const json = JSON.stringify(ledger);
  try { localStorage.setItem('coreDefender.ledger', json); } catch (_) {}
  if (location.protocol === 'file:') return;
  try {
    if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/ledger', new Blob([json], { type: 'application/json' }));
    else fetch('/api/ledger', { method: 'PUT', body: json }).catch(() => {});
  } catch (_) {}
}
export function startInsight() {
  setInterval(() => { sampleSecond(); if (++dirty >= 120) { dirty = 0; saveLedger(); } }, 1000);
  addEventListener('beforeunload', () => saveLedger(true));
}

// ------------------------------------------------------------------ reading a day
export function fmtTime(min) {
  const d = new Date(2000, 0, 1, Math.floor(min / 60), min % 60);
  return d.toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}
export const fmtDur = (min) => (min >= 60 ? tr('dur.hm', { h: Math.floor(min / 60), m: min % 60 }) : tr('dur.m', { m: min }));
function series(d, c) { return Array.from(d[c], dec); }
function bestWindow(s, w = 12) {
  let best = null;
  for (let i = 0; i + w <= s.length; i++) {
    let sum = 0, n = 0;
    for (let j = i; j < i + w; j++) if (s[j] != null) { sum += s[j]; n++; }
    if (n >= w / 2 && (!best || sum / n > best.v)) best = { i, v: sum / n };
  }
  return best;
}
// a short storybook account of one day: the machine's rhythm and the kingdom's events
export function story(k) {
  const d = ledger.days[k];
  if (!d || d.upS < 60) return { lines: [tr('ch.none')], watched: 0 };
  const L = [], watched = Math.round(d.upS / 60);
  const cpu = series(d, 'c'), gpu = series(d, 'g'), ram = series(d, 'r');
  const present = cpu.filter((v) => v != null);
  const avg = present.reduce((a, b) => a + b, 0) / Math.max(1, present.length);
  L.push(tr('ch.watch', { t: fmtDur(watched) }) + ' ' + tr(avg < 0.15 ? 'ch.quiet' : avg < 0.4 ? 'ch.steady' : 'ch.busy', { p: Math.round(avg * 100) }));
  const bw = bestWindow(cpu);
  if (bw && bw.v > 0.25) {
    const pk = d.peaks.cpu;
    L.push(tr('ch.busiest', { time: fmtTime(bw.i * 5), p: Math.round(bw.v * 100) }) + (pk && pk[2] ? tr('ch.who', { name: pk[2] }) : '') + '.');
  }
  const gw = bestWindow(gpu);
  if (gw && gw.v > 0.35) L.push(tr('ch.forge', { time: fmtTime(gw.i * 5), p: Math.round(gw.v * 100) }) + (d.peaks.gpu?.[2] ? tr('ch.who', { name: d.peaks.gpu[2] }) : '') + '.');
  const rp = d.peaks.ram;
  if (rp && rp[1] > 0.85) L.push(tr('ch.ram', { time: fmtTime(rp[0]), p: Math.round(rp[1] * 100) }) + (rp[2] ? tr('ch.who', { name: rp[2] }) : '') + '.');
  const ev = d.ev, of = (kind) => ev.filter((e) => e[1] === kind);
  const el = of('elite');
  if (el.length) {
    const names = [...new Set(el.map((e) => e[3]).filter(Boolean))].slice(0, 3);
    L.push(tr('ch.elites', { n: el.length }) + (names.length ? tr('ch.bornOf', { names: names.join(', ') }) : '') + '.');
  }
  const hs = of('herald');
  if (hs.length) L.push(tr('ch.heralds', { n: hs.length }));
  const list = (kind, f) => [...new Set(of(kind).map(f))].join(', ');
  if (of('proj').length) L.push(tr('ch.built', { list: list('proj', (e) => tr('proj.' + e[2] + (e[2] !== 'spire' && +e[3] > 1 ? '.2' : ''))) }));
  if (of('relic').length) L.push(tr('ch.found', { list: list('relic', (e) => tr('relic.' + e[2])) }));
  if (of('seen').length) L.push(tr('ch.seen', { list: list('seen', (e) => tr((e[3] === 'cr' ? 'cr.' : e[3] === 'g' ? 'g.' : 's.') + e[2])) }));
  if (of('fest').length) L.push(tr('ch.fest', { name: tr('fest.' + of('fest')[0][2]) }));
  return { lines: L, watched, avg };
}
// SVG timeline of one day: soft CPU area, GPU and RAM lines, event marks, gaps left blank
export function timelineSVG(k) {
  const d = ledger.days[k];
  const W = 288, H = 64, top = 8, base = 56;
  if (!d) return '';
  const y = (v) => base - v * (base - top);
  const paths = (c) => {
    const s = series(d, c); let out = '', open = false;
    s.forEach((v, i) => { if (v == null) { open = false; return; } out += (open ? 'L' : 'M') + i + ',' + y(v).toFixed(1); open = true; });
    return out;
  };
  const area = (() => {
    const s = series(d, 'c'); let out = '', run = [];
    const flush = () => { if (run.length) { out += `M${run[0][0]},${base}` + run.map(([i, v]) => `L${i},${y(v).toFixed(1)}`).join('') + `L${run[run.length - 1][0] + 1},${y(run[run.length - 1][1]).toFixed(1)}L${run[run.length - 1][0] + 1},${base}Z`; run = []; } };
    s.forEach((v, i) => (v == null ? flush() : run.push([i, v]))); flush();
    return out;
  })();
  const evCol = { elite: 'var(--p-coral)', herald: 'var(--p-gold)', proj: 'var(--p-teal)', relic: 'var(--p-gold)', seen: 'var(--p-lavender)', fest: 'var(--p-rose)', rank: 'var(--p-teal)' };
  const marks = d.ev.map((e) => `<circle cx="${(e[0] / 5).toFixed(1)}" cy="4" r="1.8" fill="${evCol[e[1]] || 'var(--p-stone2)'}"><title>${fmtTime(e[0])} · ${evTitle(e)}</title></circle>`).join('');
  const ticks = [0, 6, 12, 18, 24].map((h) => `<line x1="${h * 12}" x2="${h * 12}" y1="${top}" y2="${base}" class="tk"/><text x="${Math.min(282, Math.max(4, h * 12))}" y="63.5" class="tl">${h === 24 ? '' : fmtTime(h * 60).replace(':00', '')}</text>`).join('');
  const now = k === dayKey() ? `<line x1="${(minuteNow() / 5).toFixed(1)}" x2="${(minuteNow() / 5).toFixed(1)}" y1="${top - 2}" y2="${base}" class="now"/>` : '';
  return `<svg class="tline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${ticks}
    <path d="${area}" fill="var(--p-coral)" fill-opacity=".28"/><path d="${paths('c')}" fill="none" stroke="var(--p-coral)" stroke-width="1"/>
    <path d="${paths('g')}" fill="none" stroke="var(--p-lavender)" stroke-width="1"/><path d="${paths('r')}" fill="none" stroke="var(--p-sage)" stroke-width="1" stroke-dasharray="2 1.5"/>
    <line x1="0" x2="${W}" y1="${base}" y2="${base}" class="bl"/>${now}${marks}</svg>`;
}
function evTitle(e) {
  const [, kind, a, b] = e;
  if (kind === 'elite') return tr('foe.' + a) + (b ? ' · ' + b : '');
  if (kind === 'herald') return tr('h.t.' + a) + (b ? ' · ' + b : '');
  if (kind === 'proj') return tr('proj.' + a + (a !== 'spire' && +b > 1 ? '.2' : ''));
  if (kind === 'relic') return tr('relic.' + a);
  if (kind === 'seen') return tr((b === 'cr' ? 'cr.' : b === 'g' ? 'g.' : 's.') + a);
  if (kind === 'fest') return tr('fest.' + a);
  if (kind === 'rank') return tr('rank.' + a);
  return kind;
}

// ------------------------------------------------------------------ the Warden's Lens (readings pinned to the scenery)
export const lens = { on: (() => { try { return localStorage.getItem('coreDefender.lens') === '1'; } catch (_) { return false; } })(), peekUntil: 0, hover: false };
export function setLens(on) { lens.on = on; try { localStorage.setItem('coreDefender.lens', on ? '1' : '0'); } catch (_) {} }
export const lensWanted = () => lens.on || lens.hover || performance.now() < lens.peekUntil;
export function peekLens(sec = 10) { lens.peekUntil = performance.now() + sec * 1000; }
