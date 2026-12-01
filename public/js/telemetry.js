// Telemetry: live machine data from the local companion server, or a clearly
// labelled simulator with workload scenarios. Exposes smoothed 0..1 signals.
import { clamp, lerp, noise1, rand } from './util.js';

export const SCENARIOS = {
  idle:      { name: 'Idle desk',        desc: 'Machine resting. A quiet day in the kingdom.', cpu: 0.05, gpu: 0.03, ram: 0.40, disk: 0.02, net: 0.06, procs: 190 },
  writing:   { name: 'Writing & email',  desc: 'Light typing bursts, occasional sync.',        cpu: 0.14, gpu: 0.07, ram: 0.52, disk: 0.06, net: 0.25, procs: 230, burst: 'typing' },
  browsing:  { name: 'Browsing',         desc: 'Tabs, video, page loads.',                     cpu: 0.24, gpu: 0.18, ram: 0.63, disk: 0.08, net: 0.55, procs: 260, burst: 'pages' },
  compiling: { name: 'Compiling code',   desc: 'All cores busy, disk churn.',                  cpu: 0.86, gpu: 0.04, ram: 0.71, disk: 0.62, net: 0.10, procs: 300, burst: 'build' },
  gaming:    { name: 'Gaming',           desc: 'GPU pinned, steady CPU.',                      cpu: 0.52, gpu: 0.94, ram: 0.74, disk: 0.10, net: 0.35, procs: 240 },
  render:    { name: 'Video render',     desc: 'Everything at full tilt.',                     cpu: 0.95, gpu: 0.82, ram: 0.83, disk: 0.48, net: 0.05, procs: 250 },
  download:  { name: 'Big download',     desc: 'Network saturated, disk writing.',             cpu: 0.16, gpu: 0.04, ram: 0.55, disk: 0.58, net: 0.96, procs: 220 },
  leak:      { name: 'Memory leak',      desc: 'RAM slowly climbs toward the ceiling.',        cpu: 0.30, gpu: 0.05, ram: 0.60, disk: 0.12, net: 0.10, procs: 215, burst: 'leak' },
  custom:    { name: 'Custom sliders',   desc: 'Set every reading by hand.',                   cpu: 0.30, gpu: 0.20, ram: 0.55, disk: 0.15, net: 0.20, procs: 220 },
};

const KEYS = ['cpu', 'gpu', 'ram', 'disk', 'net'];

export const tele = {
  mode: 'sim',            // 'live' | 'sim'
  wantLive: true,
  liveAvailable: false,
  liveStatus: 'connecting',
  probe: 'unknown',
  scenario: 'writing',
  custom: { ...SCENARIOS.custom },
  raw: { cpu: 0, gpu: 0, ram: 0.5, disk: 0, net: 0, procs: 200, cores: [] },
  avail: { cpu: true, gpu: true, ram: true, disk: true, net: true, procs: true },
  s: { cpu: 0.1, gpu: 0.05, ram: 0.5, disk: 0.05, net: 0.1, procs: 200 },     // ~1.5 s smoothing
  slow: { cpu: 0.1, gpu: 0.05, ram: 0.5, disk: 0.05, net: 0.1 },              // ~10 s "sustained"
  cores: [],
  netBps: 0, diskBps: 0, ramGB: 16,
  cost: { serverCore: 0, probeMs: null },
  procBase: null,
  procEvents: [],         // queued +n / -n process changes for the world
  top: null,              // live only: busiest processes { cpu: [[name, %]], ram: [[name, MB]], gpu: [name, %] }
  diskFree: null,         // live only: [percent free, GB free, drive]
  t: 0,
  leakT: 0,
  lastLiveAt: 0,
};

let es = null;
export function connectLive() {
  if (location.protocol === 'file:') {
    tele.liveAvailable = false;
    tele.liveStatus = 'no server (opened as file)';
    tele.mode = 'sim';
    return;
  }
  try {
    es = new EventSource('/api/stream');
  } catch (e) {
    tele.liveStatus = 'unavailable';
    return;
  }
  es.onmessage = (ev) => {
    let d;
    try { d = JSON.parse(ev.data); } catch (_) { return; }
    tele.liveAvailable = true;
    tele.liveStatus = 'live';
    tele.lastLiveAt = performance.now();
    tele.probe = d.probe;
    tele.cost = d.cost || tele.cost;
    if (tele.wantLive) tele.mode = 'live';
    if (tele.mode !== 'live') return;
    const r = tele.raw;
    r.cpu = clamp(d.cpu ?? 0);
    r.ram = clamp(d.ram ?? 0.5);
    tele.ramGB = d.ramTotalGB || 16;
    tele.avail.gpu = d.gpu != null;
    tele.avail.disk = d.disk != null;
    tele.avail.net = d.netBps != null;
    tele.avail.procs = d.procs != null;
    r.gpu = clamp(d.gpu ?? 0);
    r.disk = clamp(d.disk ?? 0);
    tele.netBps = d.netBps ?? 0;
    tele.diskBps = d.diskBps ?? 0;
    r.net = netNorm(tele.netBps);
    if (d.procs != null) pushProcs(d.procs);
    tele.cores = d.cores || [];
    tele.top = d.top || null;
    tele.diskFree = d.diskFree || null;
  };
  es.addEventListener('ui', (ev) => { try { window.dispatchEvent(new CustomEvent('cd-ui', { detail: JSON.parse(ev.data) })); } catch (_) {} });
  es.addEventListener('prefs', (ev) => {
    try { window.dispatchEvent(new CustomEvent('cd-prefs', { detail: JSON.parse(ev.data) })); } catch (_) {}
  });
  es.onerror = () => {
    if (!tele.liveAvailable) {
      tele.liveStatus = 'no companion server';
    } else {
      tele.liveStatus = 'reconnecting';
    }
  };
}

export const netNorm = (bps) => clamp((Math.log10(bps + 1) - 3) / 4.6);
export const netFromNorm = (n) => Math.pow(10, n * 4.6 + 3);

function pushProcs(n) {
  const prev = tele.raw.procs;
  tele.raw.procs = n;
  if (tele.procBase == null) { tele.procBase = n; return; }
  tele.procBase = Math.min(tele.procBase + 0.02, n);   // slowly forgiving baseline
  const d = Math.round(n - prev);
  if (d !== 0 && Math.abs(d) < 40) tele.procEvents.push(d);
}

export function setMode(live) {
  tele.wantLive = live;
  tele.mode = live && tele.liveAvailable ? 'live' : 'sim';
  if (tele.mode === 'sim') tele.procBase = null;
}
export function setScenario(key) {
  tele.scenario = key;
  tele.leakT = 0;
  tele.procBase = null;
}

// ---------- simulator ----------
let simBurst = 0, simBurstKey = 'cpu', nextBurst = 4;
let simProcAcc = 0;
function simulate(dt) {
  const sc = tele.scenario === 'custom' ? tele.custom : SCENARIOS[tele.scenario];
  const t = tele.t;
  nextBurst -= dt;
  if (nextBurst <= 0) {
    nextBurst = rand(5, 14);
    simBurst = rand(0.15, 0.45);
    simBurstKey = sc.burst === 'pages' ? 'net' : sc.burst === 'build' ? 'disk' : 'cpu';
  }
  simBurst = Math.max(0, simBurst - dt * 0.12);
  const r = tele.raw;
  const wob = (k, amp, sp) => noise1(t * sp, k) * amp;
  const custom = tele.scenario === 'custom';
  const j = custom ? 0.25 : 1;
  r.cpu = clamp(sc.cpu + wob(1, 0.07 * j, 0.6) + (simBurstKey === 'cpu' ? simBurst : 0) + (sc.burst === 'typing' ? Math.max(0, wob(7, 0.12, 2.2)) : 0));
  r.gpu = clamp(sc.gpu + wob(2, 0.05 * j, 0.5));
  r.disk = clamp(sc.disk + wob(3, 0.08 * j, 0.9) + (simBurstKey === 'disk' ? simBurst : 0));
  r.net = clamp(sc.net + wob(4, 0.08 * j, 0.7) + (simBurstKey === 'net' ? simBurst : 0));
  if (sc.burst === 'leak') {
    tele.leakT += dt;
    r.ram = clamp(sc.ram + Math.min(0.38, tele.leakT * 0.0035) + wob(5, 0.01, 0.3));
  } else {
    r.ram = clamp(sc.ram + wob(5, 0.02 * j, 0.2));
  }
  const cores = Math.max(4, navigator.hardwareConcurrency || 8);
  tele.cores = Array.from({ length: Math.min(cores, 16) }, (_, i) => clamp(r.cpu + noise1(t * 1.3, 20 + i) * 0.25));
  tele.netBps = netFromNorm(r.net);
  tele.diskBps = r.disk * 180e6;
  tele.ramGB = 16;
  for (const k of KEYS) tele.avail[k] = true;
  tele.avail.procs = true;
  // process churn: more churn with more cpu
  simProcAcc += dt * (0.15 + r.cpu * 0.8);
  if (simProcAcc > 1) {
    simProcAcc = 0;
    const target = sc.procs + Math.round(noise1(t * 0.05, 9) * 12);
    const step = Math.sign(target - r.procs) * Math.ceil(Math.abs(target - r.procs) * 0.4) || (Math.random() < 0.5 ? 1 : -1);
    pushProcs(r.procs + step);
  }
}

export function updateTelemetry(dt) {
  tele.t += dt;
  if (tele.mode === 'live' && performance.now() - tele.lastLiveAt > 8000 && tele.lastLiveAt > 0) {
    // live feed stalled: fall back to the simulator transparently, keep label honest
    tele.mode = 'sim';
    tele.liveStatus = 'live feed lost';
  }
  if (tele.mode === 'sim') { simulate(dt); tele.top = null; tele.diskFree = null; }
  const fast = 1 - Math.exp(-dt / 1.5);
  const slow = 1 - Math.exp(-dt / 10);
  for (const k of KEYS) {
    tele.s[k] = lerp(tele.s[k], tele.raw[k], fast);
    tele.slow[k] = lerp(tele.slow[k], tele.raw[k], slow);
  }
  tele.s.procs = lerp(tele.s.procs, tele.raw.procs, fast);
}

export function fmtBytes(bps) {
  if (bps < 1024) return bps.toFixed(0) + ' B/s';
  if (bps < 1048576) return (bps / 1024).toFixed(0) + ' KB/s';
  return (bps / 1048576).toFixed(1) + ' MB/s';
}
