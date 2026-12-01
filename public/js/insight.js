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
import { cameos, cameoLabel } from './cameos.js';
import './chronicle-text.js';

const B5 = 288;                       // five-minute buckets in a day
const CH = ['c', 'g', 'r', 'd', 'n'];  // cpu gpu ram disk net
const KEEP_DAYS = 8;
export const ledger = { v: 1, days: {} };
export const escapeHTML = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const minuteNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const enc = (v) => Math.round(clamp(v) * 35).toString(36);
export const dec = (ch) => /^[0-9a-z]$/i.test(ch || '') ? parseInt(ch, 36) / 35 : null;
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
  if (d.ev.length > 600) d.ev.shift();
}

// ------------------------------------------------------------------ sampling (once a second, frames or not)
export const recent = { cpu: [], gpu: [], ram: [], disk: [], net: [] };
const RK = ['cpu', 'gpu', 'ram', 'disk', 'net'];
let bucket = { key: '', i: -1 };
let rec = { sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0], tick: 0 };
function sampleSecond() {
  const live = tele.mode === 'live' && tele.liveAvailable;
  if (live) {
    const now = new Date(), k = dayKey(now), i = Math.floor((now.getHours() * 60 + now.getMinutes()) / 5);
    if (k !== bucket.key || i !== bucket.i) bucket = { key: k, i, sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0] };
    const d = day(k);
    CH.forEach((c, j) => {
      const r = RK[j];
      if (!tele.avail[r]) return;
      const v = tele.raw[r];
      bucket.sum[j] += v;
      const s = d[c] || '.'.repeat(B5);
      d[c] = s.slice(0, i) + enc(bucket.sum[j] / ++bucket.count[j]) + s.slice(i + 1);
      rec.sum[j] += v; rec.count[j]++;
    });
    d.upS++;
    // peaks from the ~10 s smoothed signal, with the process behind them
    for (const [res, val] of [['cpu', tele.slow.cpu], ['gpu', tele.slow.gpu], ['ram', tele.slow.ram]]) {
      if (res === 'gpu' && !tele.avail.gpu) continue;
      if (!d.peaks[res] || val > d.peaks[res][1] + 0.01) { const cu = culprit(res); d.peaks[res] = [now.getHours() * 60 + now.getMinutes(), +val.toFixed(3), cu ? cu.name : '']; }
    }
    heralds();
  }
  if (++rec.tick >= 30) {
    RK.forEach((r, j) => {
      recent[r].push(rec.count[j] ? rec.sum[j] / rec.count[j] : null);
      if (recent[r].length > 60) recent[r].shift();
    });
    rec = { sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0], tick: 0 };
  }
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
  let server = null, cached = null;
  try { server = await (await fetch('/api/ledger', { cache: 'no-store' })).json(); } catch (_) {}
  try { cached = JSON.parse(localStorage.getItem('coreDefender.ledger') || 'null'); } catch (_) {}
  const valid = (d) => d?.v === 1 && d.days;
  const d = valid(cached) && (!valid(server) || (cached.updatedAt || 0) > (server.updatedAt || 0)) ? cached : server;
  if (valid(d)) Object.assign(ledger.days, d.days);
}
export function saveLedger(beacon = false) {
  const json = JSON.stringify({ ...ledger, updatedAt: Date.now() });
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
function series(d, c) { return Array.from(d?.[c] || '.'.repeat(B5), dec); }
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
  if (!d) return { lines: [], watched: 0 };
  const L = [], watched = Math.round(d.upS / 60);
  const cpu = series(d, 'c'), gpu = series(d, 'g'), ram = series(d, 'r');
  const present = cpu.filter((v) => v != null);
  const avg = present.reduce((a, b) => a + b, 0) / Math.max(1, present.length);
  if (watched && present.length) L.push(tr('ch.watch', { t: fmtDur(watched) }) + ' ' + tr(avg < 0.15 ? 'ch.quiet' : avg < 0.4 ? 'ch.steady' : 'ch.busy', { p: Math.round(avg * 100) }));
  const bw = bestWindow(cpu);
  if (bw && bw.v > 0.25) {
    const pk = d.peaks.cpu;
    L.push(tr('ch.busiest', { time: fmtTime(bw.i * 5), p: Math.round(bw.v * 100) }) + (pk?.[2] && pk[0] >= bw.i * 5 && pk[0] < bw.i * 5 + 60 ? tr('ch.who', { name: pk[2] }) : '') + '.');
  }
  const gw = bestWindow(gpu);
  const gp = d.peaks.gpu;
  if (gw && gw.v > 0.35) L.push(tr('ch.forge', { time: fmtTime(gw.i * 5), p: Math.round(gw.v * 100) }) + (gp?.[2] && gp[0] >= gw.i * 5 && gp[0] < gw.i * 5 + 60 ? tr('ch.who', { name: gp[2] }) : '') + '.');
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
  if (of('seen').length) L.push(tr('ch.seen', { list: list('seen', evTitle) }));
  if (of('fest').length) L.push(tr('ch.fest', { name: tr('fest.' + of('fest')[0][2]) }));
  return { lines: L, watched, avg };
}
// Each signal has the same scale and time window. A horizontal segment represents one bucket.
export const clock = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
export const chronRanges = [[0, 1440], [0, 360], [360, 720], [720, 1080], [1080, 1440]];
export function timelineSVG(k, range = chronRanges[0]) {
  const d = ledger.days[k], [start, end] = range;
  const span = end - start;
  const x = (minute) => (minute - start) / span * 720;
  const y = (v) => 42 - v * 40;
  const anchor = k === dayKey() && minuteNow() >= start && minuteNow() < end ? x(minuteNow()) : null;
  return `<div class="chron-charts">${[['c', 'CPU', 'cpu'], ['g', 'GPU', 'gpu'], ['r', 'RAM', 'ram']].map(([channel, name, key]) => {
    const bins = series(d, channel).slice(start / 5, end / 5);
    let line = '', area = '', runStart = null, previous = null;
    const close = (px) => {
      if (runStart != null) area += `L${px},42H${runStart}Z`;
      runStart = previous = null;
    };
    bins.forEach((v, i) => {
      const px = x(start + i * 5), next = x(start + (i + 1) * 5);
      if (v == null) { close(px); return; }
      const py = y(v).toFixed(1);
      if (previous == null) {
        runStart = px;
        line += `M${px},${py}`;
        area += `M${px},42V${py}`;
      } else {
        line += `V${py}`;
        area += `V${py}`;
      }
      line += `H${next}`;
      area += `H${next}`;
      previous = v;
    });
    close(720);
    const peak = d?.peaks?.[key];
    const highest = Math.max(-1, ...bins.filter((v) => v != null));
    const peakInRange = peak && peak[0] >= start && peak[0] < end;
    const summary = highest < 0 ? tr('ch.noReadings') : peakInRange
      ? tr('ch.peak', { p: Math.round(peak[1] * 100), time: clock(peak[0]) })
      : tr('ch.bucketPeak', { p: Math.round(highest * 100), time: clock(start + bins.indexOf(highest) * 5) });
    return `<div class="chron-track ${key}"><div class="track-head"><b>${name}</b><span>${escapeHTML(summary)}${peakInRange && highest >= 0 && peak[2] ? ' · ' + escapeHTML(peak[2]) : ''}</span></div>
      <div class="track-plot"><div class="track-scale" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div class="track-field"><svg viewBox="0 0 720 44" preserveAspectRatio="none" aria-hidden="true">
        <path class="graph-grid" d="M0,2H720 M0,22H720 M0,42H720 M180,2V42 M360,2V42 M540,2V42"/>
        <path class="graph-area" d="${area}"/><path class="graph-line" d="${line}"/>
        ${anchor == null ? '' : `<path class="graph-now" d="M${anchor},2V42"/>`}
      </svg>${highest < 0 ? `<span class="track-empty">${tr('ch.noReadings')}</span>` : ''}</div></div>
    </div>`;
  }).join('')}<div class="graph-axis" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<span>${clock(start + span * i / 4)}</span>`).join('')}</div></div>`;
}
const categories = { elite: 'pressure', herald: 'pressure', proj: 'progress', relic: 'progress', fest: 'progress', rank: 'progress', decor: 'progress', market: 'progress' };
const symbols = { pressure: '▲', progress: '◆', wonder: '✦', rare: '★' };
const cameoOf = ([, kind, key, source]) => kind === 'seen' && source === 'cameo' && Object.hasOwn(cameos, key) ? cameos[key] : null;
const wonderSources = new Set(['wonder', 'cameo']);
const categoryOf = (event) => cameoOf(event)?.rare ? 'rare' : categories[event[1]] || 'wonder';
const renderSymbol = (kind) => `<span class="event-symbol ${kind}" aria-label="${tr(kind === 'rare' ? 'wonder.rare' : 'ch.' + kind)}">${symbols[kind]}</span>`;
export function eventMarkers(k, [from, to], selected) {
  const step = (to - from) / 6, events = ledger.days[k]?.ev || [];
  return Array.from({ length: 6 }, (_, i) => {
    const start = from + i * step, end = start + step;
    const bin = events.filter(e => e[0] >= start && e[0] < end);
    const kinds = [...new Set(bin.map(categoryOf))];
    const label = `${clock(start)}–${clock(end)} · ${tr('ch.eventCount', { n: bin.length })}` +
      (kinds.includes('rare') ? ' · ' + tr('wonder.rare') : '');
    return !bin.length ? '<span aria-hidden="true"></span>' : `<button data-do="bin:${i}" aria-pressed="${i === selected}" title="${label}" aria-label="${label}">${kinds.map(renderSymbol).join('')}</button>`;
  }).join('');
}
export function chronicleEvents(k, range, hour) {
  const events = (ledger.days[k]?.ev || []).filter(e => e[0] >= range[0] && e[0] < range[1]);
  const groups = new Map();
  for (const event of events) {
    const at = Math.floor(event[0] / 60);
    if (!groups.has(at)) groups.set(at, []);
    groups.get(at).push(event);
  }
  const marks = [...groups].sort(([a], [b]) => a - b).map(([at, entries]) => {
    const kinds = [...new Set(entries.map(categoryOf))];
    return `<button class="mini${at === hour ? ' on' : ''}" data-do="hour:${at}" aria-pressed="${at === hour}" title="${tr('ch.eventCount', { n: entries.length })}">${clock(at * 60)} ${kinds.map(renderSymbol).join('')}</button>`;
  }).join('');
  const chosen = groups.get(hour);
  const rows = (chosen || events).slice().reverse().sort((a, b) => b[0] - a[0]);
  return `${marks ? `<div class="scen">${tr('ch.eventsHint')}</div><div class="event-filters seg"><button class="mini${chosen ? '' : ' on'}" data-do="hour:all" aria-pressed="${!chosen}">${tr('ch.allEvents')}</button>${marks}</div>` : ''}
    ${rows.length ? `<ol class="event-log">${rows.map(e => {
      const cameo = cameoOf(e);
      return `<li${cameo?.rare ? ' class="rare"' : ''}>${renderSymbol(categoryOf(e))}<time>${clock(e[0])}</time><div><b>${escapeHTML(evTitle(e))}</b>${cameo ? `<small>${escapeHTML(cameoLabel(cameo, tr))}</small>` : ''}<span>${escapeHTML(evEffect(e))}</span></div></li>`;
    }).join('')}</ol>` : `<div class="scen">${tr('ch.emptyEvents')}</div>`}`;
}
function evTitle(e) {
  const [, kind, a, b] = e;
  if (kind === 'elite') return tr('foe.' + a) + (b ? ' · ' + b : '');
  if (kind === 'herald') return tr('h.t.' + a) + (b ? ' · ' + b : '');
  if (kind === 'proj') return tr('proj.' + a + (a !== 'spire' && +b > 1 ? '.2' : '')) + (a === 'spire' ? ' · ' + b : '');
  if (kind === 'relic') return tr('relic.' + a);
  if (kind === 'seen') return tr((b === 'cr' ? 'cr.' : b === 'g' ? 'g.' : wonderSources.has(b) ? 'wonder.' : 's.') + a);
  if (kind === 'fest') return tr('fest.' + a);
  if (kind === 'market') return tr('ch.market');
  if (kind === 'rank') return tr('rank.' + a);
  if (kind === 'glass') return tr('glass.' + a);
  if (kind === 'decor') return tr('decor.' + a);
  return kind;
}
function evEffect([, kind, a, b]) {
  if (kind === 'proj') return tr('perk.' + a + (+b > 1 && a !== 'spire' && a !== 'keep' ? '.2' : ''));
  if (kind === 'seen' && wonderSources.has(b)) return tr('wonder.' + a + '.d');
  if (kind === 'seen' && b === 'g') return tr('ch.effect.guest');
  if (kind === 'decor') return tr('decor.' + a + '.d');
  if (kind === 'market') return tr('ch.effect.market', { gold: a, wood: b });
  const key = 'ch.effect.' + kind;
  const desc = tr(key);
  return desc === key ? '' : desc;
}

// ------------------------------------------------------------------ the Warden's Lens (readings pinned to the scenery)
export const lens = { on: (() => { try { return localStorage.getItem('coreDefender.lens') === '1'; } catch (_) { return false; } })(), peekUntil: 0, hover: false };
export function setLens(on) {
  lens.on = on;
  if (!on) { lens.peekUntil = 0; lens.hover = false; }
  try { localStorage.setItem('coreDefender.lens', on ? '1' : '0'); } catch (_) {}
}
export const lensWanted = () => lens.on || lens.hover || performance.now() < lens.peekUntil;
export function peekLens(sec = 10) { lens.peekUntil = performance.now() + sec * 1000; }
