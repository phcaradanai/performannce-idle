// Insight: what the kingdom knows about the machine, beyond the moment.
//  * the Ledger (v2): a bounded rolling 5-hour history (5-minute buckets of CPU, GPU,
//    RAM, disk and network, plus peaks and notable kingdom events). Expired data older
//    than 5 hours is automatically purged in memory and on disk so storage stays tiny.
//    Player progression, saves, collections and discoveries live separately in save.json.
//  * recent: the last half hour at 30 s resolution, for the Lens sparklines.
//  * culprits: which real process is behind a load (information only, never a reward).
//  * heralds: rare, gentle notices about sustained CPU, memory pressure and low disk space.
import { tele } from './telemetry.js';
import { clamp } from './util.js';
import { t as tr, lang } from './i18n.js';
import { cameos, cameoLabel } from './cameos.js';
import './chronicle-text.js';

export const WINDOW_HOURS = 5;
export const WINDOW_MS = WINDOW_HOURS * 3600 * 1000;
const BUCKET_MS = 5 * 60 * 1000;
const MAX_BUCKETS = 60;
const MAX_PEAKS = 30;
const MAX_EVENTS = 160;
const CH = ['c', 'g', 'r', 'd', 'n'];  // cpu gpu ram disk net

export const ledger = { v: 2, buckets: [], peaks: [], ev: [] };
export const escapeHTML = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayList = () => [dayKey()];
export const dec = (ch) => /^[0-9a-z]$/i.test(ch || '') ? parseInt(ch, 36) / 35 : null;

export function pruneLedger(now = Date.now()) {
  const bucketCutoff = Math.floor((now - WINDOW_MS) / BUCKET_MS) * BUCKET_MS;
  const cutoff = now - WINDOW_MS;

  // Deduplicate and bound 5-minute buckets to the rolling 5-hour window
  const byT = new Map();
  for (const b of ledger.buckets) {
    if (!b || typeof b.t !== 'number') continue;
    if (b.t < bucketCutoff || b.t > now + BUCKET_MS) continue;
    byT.set(b.t, b);
  }
  ledger.buckets = [...byT.values()].sort((a, b) => a.t - b.t).slice(-MAX_BUCKETS);

  // Purge expired peaks and cap count
  ledger.peaks = (ledger.peaks || [])
    .filter((p) => p && typeof p.t === 'number' && p.t >= cutoff && p.t <= now + 60000)
    .sort((a, b) => a.t - b.t)
    .slice(-MAX_PEAKS);

  // Purge expired routine events and cap count
  ledger.ev = (ledger.ev || [])
    .filter((e) => Array.isArray(e) && typeof e[0] === 'number' && e[0] >= cutoff && e[0] <= now + 60000)
    .sort((a, b) => a[0] - b[0])
    .slice(-MAX_EVENTS);
}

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
export const KIND_RES = { brute: 'cpu', wyrm: 'gpu', wraith: 'ram', golem: 'disk' };

// ------------------------------------------------------------------ notable events in the rolling window
let noteHook = null;
export const setNoteHook = (fn) => { noteHook = fn; };
export function note(kind, a = '', b = '') {
  try { noteHook?.(kind, a, b); } catch { /* a suggestion must never break the ledger */ }
  const now = Date.now();
  ledger.ev.push([now, kind, a, b]);
  if (ledger.ev.length > MAX_EVENTS) pruneLedger(now);
}

// ------------------------------------------------------------------ sampling (once a second, frames or not)
export const recent = { cpu: [], gpu: [], ram: [], disk: [], net: [] };
const RK = ['cpu', 'gpu', 'ram', 'disk', 'net'];
let bucket = { t: 0, sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0] };
let rec = { sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0], tick: 0 };

function getBucket(bt) {
  let b = ledger.buckets.find((x) => x.t === bt);
  if (!b) {
    b = { t: bt, c: null, g: null, r: null, d: null, n: null, upS: 0 };
    ledger.buckets.push(b);
  }
  return b;
}

function sampleSecond() {
  const now = Date.now();
  const live = tele.mode === 'live' && tele.liveAvailable;
  if (live) {
    const bt = Math.floor(now / BUCKET_MS) * BUCKET_MS;
    if (bt !== bucket.t) {
      bucket = { t: bt, sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0] };
      pruneLedger(now);
    }
    const b = getBucket(bt);
    CH.forEach((c, j) => {
      const r = RK[j];
      if (!tele.avail[r]) return;
      const v = clamp(tele.raw[r]);
      bucket.sum[j] += v;
      b[c] = +(bucket.sum[j] / ++bucket.count[j]).toFixed(3);
      rec.sum[j] += v; rec.count[j]++;
    });
    b.upS = (b.upS || 0) + 1;

    // Peaks per 5-minute bucket from the ~10 s smoothed signal
    for (const [res, val] of [['cpu', tele.slow.cpu], ['gpu', tele.slow.gpu], ['ram', tele.slow.ram]]) {
      if (res === 'gpu' && !tele.avail.gpu) continue;
      const existing = ledger.peaks.find((p) => p.res === res && Math.floor(p.t / BUCKET_MS) * BUCKET_MS === bt);
      if (!existing) {
        const cu = culprit(res);
        ledger.peaks.push({ t: now, res, v: +clamp(val).toFixed(3), who: cu ? cu.name : '' });
      } else if (val > existing.v + 0.01) {
        const cu = culprit(res);
        existing.t = now;
        existing.v = +clamp(val).toFixed(3);
        existing.who = cu ? cu.name : existing.who;
      }
    }
    heralds();
  }
  if (++rec.tick >= 30) {
    RK.forEach((r, j) => {
      recent[r].push(rec.count[j] ? rec.sum[j] / rec.count[j] : null);
      if (recent[r].length > 60) recent[r].shift();
    });
    rec = { sum: [0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0], tick: 0 };
    pruneLedger(now);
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
export function heraldTest() { fire('cpu', tr('h.cpu'), tr('h.cpu.who', { name: 'python', p: 91 }), 'python'); }
function fire(type, text, sub, who) {
  note('herald', type, who || '');
  heraldHook(text, sub, type);
}

// ------------------------------------------------------------------ persistence (server file, local fallback)
let dirty = 0;
function migrateV1(d, now) {
  const cutoff = now - WINDOW_MS;
  const bucketCutoff = Math.floor(cutoff / BUCKET_MS) * BUCKET_MS;
  for (const [k, dayObj] of Object.entries(d.days || {})) {
    const [yy, mm, dd] = k.split('-').map(Number);
    if (!yy || !mm || !dd) continue;
    const dayStart = new Date(yy, mm - 1, dd, 0, 0, 0, 0).getTime();
    for (let i = 0; i < 288; i++) {
      const ts = dayStart + i * BUCKET_MS;
      if (ts < bucketCutoff || ts > now) continue;
      const c = dec(dayObj.c?.[i]), g = dec(dayObj.g?.[i]), r = dec(dayObj.r?.[i]), dk = dec(dayObj.d?.[i]), n = dec(dayObj.n?.[i]);
      if (c == null && g == null && r == null && dk == null && n == null) continue;
      ledger.buckets.push({ t: ts, c, g, r, d: dk, n, upS: 300 });
    }
    for (const [res, pk] of Object.entries(dayObj.peaks || {})) {
      if (!Array.isArray(pk)) continue;
      const ts = dayStart + pk[0] * 60000;
      if (ts >= cutoff && ts <= now) ledger.peaks.push({ t: ts, res, v: pk[1], who: pk[2] || '' });
    }
    for (const ev of dayObj.ev || []) {
      if (!Array.isArray(ev)) continue;
      const ts = dayStart + ev[0] * 60000;
      if (ts >= cutoff && ts <= now) ledger.ev.push([ts, ev[1], ev[2] || '', ev[3] || '']);
    }
  }
}

export async function loadLedger() {
  let server = null, cached = null;
  try { server = await (await fetch('/api/ledger', { cache: 'no-store' })).json(); } catch (_) {}
  try { cached = JSON.parse(localStorage.getItem('coreDefender.ledger') || 'null'); } catch (_) {}
  const valid = (d) => d && ((d.v === 2 && Array.isArray(d.buckets)) || (d.v === 1 && d.days));
  const d = valid(cached) && (!valid(server) || (cached.updatedAt || 0) > (server.updatedAt || 0)) ? cached : server;
  const now = Date.now();
  ledger.buckets = []; ledger.peaks = []; ledger.ev = [];
  if (d?.v === 2) {
    ledger.buckets = Array.isArray(d.buckets) ? d.buckets : [];
    ledger.peaks = Array.isArray(d.peaks) ? d.peaks : [];
    ledger.ev = Array.isArray(d.ev) ? d.ev : [];
  } else if (d?.v === 1 && d.days) {
    migrateV1(d, now);
  }
  pruneLedger(now);
  if (d?.v === 1) saveLedger();
}

export function saveLedger(beacon = false) {
  const now = Date.now();
  pruneLedger(now);
  const json = JSON.stringify({ ...ledger, updatedAt: now });
  try { localStorage.setItem('coreDefender.ledger', json); } catch (_) {}
  if (location.protocol === 'file:') return;
  try {
    if (beacon && navigator.sendBeacon) navigator.sendBeacon('/api/ledger', new Blob([json], { type: 'application/json' }));
    else fetch('/api/ledger', { method: 'PUT', body: json, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
  } catch (_) {}
}

export function startInsight() {
  setInterval(() => { sampleSecond(); if (++dirty >= 90) { dirty = 0; saveLedger(); } }, 1000);
  addEventListener('beforeunload', () => saveLedger(true));
}

// ------------------------------------------------------------------ reading the rolling 5-hour window
export const clockMs = (ms) => {
  const d = new Date(ms);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
};
export const clock = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
export function fmtTimeMs(ms) {
  return new Date(ms).toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}
export const fmtDur = (min) => (min >= 60 ? tr('dur.hm', { h: Math.floor(min / 60), m: min % 60 }) : tr('dur.m', { m: min }));

// Rolling window options in minutes: 5 hours, 3 hours, 1 hour, 30 min
export const chronRanges = [300, 180, 60, 30];

function windowBounds(windowMin = 300, now = Date.now()) {
  const end = Math.floor(now / BUCKET_MS) * BUCKET_MS + BUCKET_MS;
  const start = end - windowMin * 60000;
  return [start, end, now];
}

function windowBins(windowMin = 300, now = Date.now()) {
  const [start, end] = windowBounds(windowMin, now);
  const byT = new Map();
  for (const b of ledger.buckets) byT.set(b.t, b);
  const count = Math.max(1, Math.round((end - start) / BUCKET_MS));
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = start + i * BUCKET_MS;
    out.push({ t, b: byT.get(t) || null });
  }
  return { start, end, now, out };
}

function bestWindowBuckets(bins, ch, w = 6) {
  let best = null;
  for (let i = 0; i + w <= bins.length; i++) {
    let sum = 0, n = 0;
    for (let j = i; j < i + w; j++) {
      const v = bins[j].b?.[ch];
      if (v != null) { sum += v; n++; }
    }
    if (n >= Math.ceil(w / 2) && (!best || sum / n > best.v)) best = { t: bins[i].t, v: sum / n };
  }
  return best;
}

export function story(windowMin = 300) {
  const now = Date.now();
  pruneLedger(now);
  const { start, end, out } = windowBins(windowMin, now);
  const L = [];
  const upS = out.reduce((a, x) => a + (x.b?.upS || 0), 0);
  const watched = Math.round(upS / 60);
  const cpuVals = out.map((x) => x.b?.c).filter((v) => v != null);
  const avg = cpuVals.reduce((a, b) => a + b, 0) / Math.max(1, cpuVals.length);
  if (watched && cpuVals.length) {
    L.push(tr('ch.watch', { t: fmtDur(watched) }) + ' ' + tr(avg < 0.15 ? 'ch.quiet' : avg < 0.4 ? 'ch.steady' : 'ch.busy', { p: Math.round(avg * 100) }));
  }
  const winBins = Math.min(12, Math.max(3, Math.floor(out.length / 4)));
  const bw = bestWindowBuckets(out, 'c', winBins);
  const peaks = ledger.peaks.filter((p) => p.t >= start && p.t <= end);
  const bestPeak = (res) => peaks.filter((p) => p.res === res).sort((a, b) => b.v - a.v)[0] || null;
  if (bw && bw.v > 0.25) {
    const pk = bestPeak('cpu');
    L.push(tr('ch.busiest', { time: fmtTimeMs(bw.t), p: Math.round(bw.v * 100) }) + (pk?.who ? tr('ch.who', { name: pk.who }) : '') + '.');
  }
  const gw = bestWindowBuckets(out, 'g', winBins);
  const gp = bestPeak('gpu');
  if (gw && gw.v > 0.35) {
    L.push(tr('ch.forge', { time: fmtTimeMs(gw.t), p: Math.round(gw.v * 100) }) + (gp?.who ? tr('ch.who', { name: gp.who }) : '') + '.');
  }
  const rp = bestPeak('ram');
  if (rp && rp.v > 0.85) {
    L.push(tr('ch.ram', { time: fmtTimeMs(rp.t), p: Math.round(rp.v * 100) }) + (rp.who ? tr('ch.who', { name: rp.who }) : '') + '.');
  }
  const ev = ledger.ev.filter((e) => e[0] >= start && e[0] <= end);
  const of = (kind) => ev.filter((e) => e[1] === kind);
  const el = of('elite');
  if (el.length) {
    const names = [...new Set(el.map((e) => e[3]).filter(Boolean))].slice(0, 3);
    L.push(tr('ch.elites', { n: el.length }) + (names.length ? tr('ch.bornOf', { names: names.join(', ') }) : '') + '.');
  }
  const hs = of('herald');
  if (hs.length) L.push(tr('ch.heralds', { n: hs.length }));
  const list = (kind, f) => [...new Set(of(kind).map(f))].join(', ');
  const projKey = (e, pre) => pre + e[2] + (e[2] !== 'spire' && +e[3] > 2 ? '.3' : e[2] !== 'spire' && +e[3] > 1 ? '.2' : '');
  if (of('proj').length) L.push(tr('ch.built', { list: list('proj', (e) => tr(projKey(e, 'proj.'))) }));
  if (of('relic').length) L.push(tr('ch.found', { list: list('relic', (e) => tr('relic.' + e[2])) }));
  if (of('seen').length) L.push(tr('ch.seen', { list: list('seen', evTitle) }));
  if (of('celeb').length) L.push(tr('ch.celeb', { list: list('celeb', (e) => tr('celeb.' + e[2])) }));
  else if (of('fest').length) L.push(tr('ch.fest', { name: tr('fest.' + of('fest')[0][2]) }));
  return { lines: L, watched, avg };
}

export function timelineSVG(windowMin = 300) {
  const now = Date.now();
  pruneLedger(now);
  const { start, end, out } = windowBins(windowMin, now);
  const span = end - start;
  const x = (ms) => ((ms - start) / span) * 720;
  const y = (v) => 42 - v * 40;
  const anchor = clamp(x(now), 0, 720);
  const peaks = ledger.peaks.filter((p) => p.t >= start && p.t <= end);

  return `<div class="chron-charts">${[['c', 'CPU', 'cpu'], ['g', 'GPU', 'gpu'], ['r', 'RAM', 'ram']].map(([channel, name, key]) => {
    let line = '', area = '', runStart = null, previous = null;
    const close = (px) => {
      if (runStart != null) area += `L${px.toFixed(1)},42H${runStart.toFixed(1)}Z`;
      runStart = previous = null;
    };
    out.forEach((slot, i) => {
      const v = slot.b?.[channel];
      const px = x(slot.t), next = x(slot.t + BUCKET_MS);
      if (v == null) { close(px); return; }
      const py = y(v).toFixed(1);
      if (previous == null) {
        runStart = px;
        line += `M${px.toFixed(1)},${py}`;
        area += `M${px.toFixed(1)},42V${py}`;
      } else {
        line += `V${py}`;
        area += `V${py}`;
      }
      line += `H${next.toFixed(1)}`;
      area += `H${next.toFixed(1)}`;
      previous = v;
    });
    close(720);
    const highestSlot = out.reduce((best, s) => (s.b?.[channel] != null && (!best || s.b[channel] > best.v) ? { v: s.b[channel], t: s.t } : best), null);
    const peak = peaks.filter((p) => p.res === key).sort((a, b) => b.v - a.v)[0] || null;
    const summary = !highestSlot ? tr('ch.noReadings') : peak
      ? tr('ch.peak', { p: Math.round(peak.v * 100), time: clockMs(peak.t) })
      : tr('ch.bucketPeak', { p: Math.round(highestSlot.v * 100), time: clockMs(highestSlot.t) });
    return `<div class="chron-track ${key}"><div class="track-head"><b>${name}</b><span>${escapeHTML(summary)}${peak && highestSlot && peak.who ? ' · ' + escapeHTML(peak.who) : ''}</span></div>
      <div class="track-plot"><div class="track-scale" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div class="track-field"><svg viewBox="0 0 720 44" preserveAspectRatio="none" aria-hidden="true">
        <path class="graph-grid" d="M0,2H720 M0,22H720 M0,42H720 M180,2V42 M360,2V42 M540,2V42"/>
        <path class="graph-area" d="${area}"/><path class="graph-line" d="${line}"/>
        <path class="graph-now" d="M${anchor.toFixed(1)},2V42"/>
      </svg>${!highestSlot ? `<span class="track-empty">${tr('ch.noReadings')}</span>` : ''}</div></div>
    </div>`;
  }).join('')}<div class="graph-axis" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<span>${clockMs(start + (span * i) / 4)}</span>`).join('')}</div></div>`;
}

const categories = { elite: 'pressure', herald: 'pressure', proj: 'progress', relic: 'progress', fest: 'progress', celeb: 'progress', rank: 'progress', decor: 'progress', market: 'progress', farm: 'progress', layout: 'progress' };
const symbols = { pressure: '▲', progress: '◆', wonder: '✦', rare: '★' };
const cameoOf = ([, kind, key, source]) => kind === 'seen' && source === 'cameo' && Object.hasOwn(cameos, key) ? cameos[key] : null;
const wonderSources = new Set(['wonder', 'cameo']);
const categoryOf = (event) => cameoOf(event)?.rare ? 'rare' : categories[event[1]] || 'wonder';
const renderSymbol = (kind) => `<span class="event-symbol ${kind}" aria-label="${tr(kind === 'rare' ? 'wonder.rare' : 'ch.' + kind)}">${symbols[kind]}</span>`;

export function eventMarkers(windowMin = 300, selected = null) {
  const now = Date.now();
  const [from, to] = windowBounds(windowMin, now);
  const step = (to - from) / 6;
  const events = ledger.ev.filter((e) => e[0] >= from && e[0] <= to);
  return Array.from({ length: 6 }, (_, i) => {
    const start = from + i * step, end = start + step;
    const bin = events.filter((e) => e[0] >= start && e[0] < end);
    const kinds = [...new Set(bin.map(categoryOf))];
    const label = `${clockMs(start)}–${clockMs(end)} · ${tr('ch.eventCount', { n: bin.length })}` +
      (kinds.includes('rare') ? ' · ' + tr('wonder.rare') : '');
    return !bin.length ? '<span aria-hidden="true"></span>' : `<button data-do="bin:${i}" aria-pressed="${i === selected}" title="${label}" aria-label="${label}">${kinds.map(renderSymbol).join('')}</button>`;
  }).join('');
}

export function chronicleEvents(windowMin = 300, binIdx = null, hour = null) {
  const now = Date.now();
  const [from, to] = windowBounds(windowMin, now);
  const size = (to - from) / 6;
  const range = binIdx == null ? [from, to] : [from + binIdx * size, from + (binIdx + 1) * size];
  const events = ledger.ev.filter((e) => e[0] >= range[0] && e[0] <= range[1]);
  const groups = new Map();
  for (const event of events) {
    const at = Math.floor(event[0] / 3600000);
    if (!groups.has(at)) groups.set(at, []);
    groups.get(at).push(event);
  }
  const marks = [...groups].sort(([a], [b]) => a - b).map(([at, entries]) => {
    const kinds = [...new Set(entries.map(categoryOf))];
    return `<button class="mini${at === hour ? ' on' : ''}" data-do="hour:${at}" aria-pressed="${at === hour}" title="${tr('ch.eventCount', { n: entries.length })}">${clockMs(at * 3600000)} ${kinds.map(renderSymbol).join('')}</button>`;
  }).join('');
  const chosen = groups.get(hour);
  const rows = (chosen || events).slice().sort((a, b) => b[0] - a[0]);
  return `${marks ? `<div class="scen">${tr('ch.eventsHint')}</div><div class="event-filters seg"><button class="mini${chosen ? '' : ' on'}" data-do="hour:all" aria-pressed="${!chosen}">${tr('ch.allEvents')}</button>${marks}</div>` : ''}
    ${rows.length ? `<ol class="event-log">${rows.map((e) => {
      const cameo = cameoOf(e);
      return `<li${cameo?.rare ? ' class="rare"' : ''}>${renderSymbol(categoryOf(e))}<time>${clockMs(e[0])}</time><div><b>${escapeHTML(evTitle(e))}</b>${cameo ? `<small>${escapeHTML(cameoLabel(cameo, tr))}</small>` : ''}<span>${escapeHTML(evEffect(e))}</span></div></li>`;
    }).join('')}</ol>` : `<div class="scen">${tr('ch.emptyEvents')}</div>`}`;
}

function evTitle(e) {
  const [, kind, a, b] = e;
  if (kind === 'elite') return tr('foe.' + a) + (b ? ' · ' + b : '');
  if (kind === 'herald') return tr('h.t.' + a) + (b ? ' · ' + b : '');
  if (kind === 'proj') {
    const suf = a !== 'spire' && +b > 2 ? '.3' : a !== 'spire' && +b > 1 ? '.2' : '';
    return tr('proj.' + a + suf) + (a === 'spire' ? ' · ' + b : '');
  }
  if (kind === 'relic') return tr('relic.' + a);
  if (kind === 'seen') {
    if (b === 'spec') return tr('spec.' + a);
    return tr((b === 'cr' ? 'cr.' : b === 'g' ? 'g.' : wonderSources.has(b) ? 'wonder.' : 's.') + a);
  }
  if (kind === 'fest') return tr('fest.' + a);
  if (kind === 'celeb') return tr('celeb.' + a);
  if (kind === 'farm') return tr('farm.ev.' + a, { name: b || '' });
  if (kind === 'layout') return tr('lay.ev.' + a);
  if (kind === 'market') return tr('ch.market');
  if (kind === 'rank') return tr('rank.' + a);
  if (kind === 'glass') return tr('glass.' + a);
  if (kind === 'decor') return tr('decor.' + a);
  return kind;
}

function evEffect([, kind, a, b]) {
  if (kind === 'proj') {
    const suf = +b > 2 && a !== 'spire' ? '.3' : +b > 1 && a !== 'spire' && a !== 'keep' ? '.2' : '';
    return tr('perk.' + a + suf);
  }
  if (kind === 'seen' && b === 'spec') return tr('spec.' + a + '.d');
  if (kind === 'seen' && wonderSources.has(b)) return tr('wonder.' + a + '.d');
  if (kind === 'seen' && b === 'g') return tr('ch.effect.guest');
  if (kind === 'celeb') return tr('celeb.' + a + '.d');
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
