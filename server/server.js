// CORE DEFENDER — zero-dependency companion server and supervisor.
//  * serves the game and streams machine telemetry (Server-Sent Events)
//  * with --app: opens the kingdom as a borderless strip docked to a screen edge
//    (a WebView2 window hosted by server/shell.ps1), keeps every helper alive,
//    and shuts everything down when the window closes.
// CPU + RAM come from Node's `os`; disk, network, GPU and process count come from
// a persistent low-priority PowerShell probe (server/probe.ps1).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PORT = Number(process.env.PORT) || 7777;
const ROOT = path.join(__dirname, '..');
const PUB = path.join(ROOT, 'public');
// a second copy on another port (development) keeps its own save
const SAVE_FILE = path.join(__dirname, PORT === 7777 ? 'save.json' : `save-${PORT}.json`);
const LEDGER_FILE = path.join(__dirname, PORT === 7777 ? 'ledger.json' : `ledger-${PORT}.json`);
const PREFS_FILE = path.join(__dirname, PORT === 7777 ? 'prefs.json' : `prefs-${PORT}.json`);
const ALBUM_FILE = path.join(__dirname, PORT === 7777 ? 'album.json' : `album-${PORT}.json`);
const ALBUM_MAX = 24;
const LOG_FILE = path.join(__dirname, 'core-defender.log');

// Serialize writes per file with unique temp files so rapid autosaves never race on Windows.
const writeQueues = new Map();
let tmpSeq = 0;
function atomicWrite(file, content, backup = false) {
  const prev = writeQueues.get(file) || Promise.resolve();
  const next = prev.then(async () => {
    const tmp = `${file}.${process.pid}.${++tmpSeq}.tmp`;
    try {
      await fs.promises.writeFile(tmp, content, 'utf8');
      if (backup) {
        try {
          if (fs.existsSync(file)) await fs.promises.copyFile(file, `${file}.bak`);
        } catch (_) {}
      }
      await fs.promises.rename(tmp, file);
    } catch (e) {
      try { await fs.promises.unlink(tmp); } catch (_) {}
      throw e;
    }
  }).catch((e) => { log('atomicWrite failed', path.basename(file), e.message); });
  writeQueues.set(file, next);
  return next;
}
const APP = process.argv.includes('--app');
const WIN = process.platform === 'win32';
const PS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
// the HR Center: a verified process list and a careful end-task (see hr.js)
let hr = null;

// ------------------------------------------------------------------ log (no console when launched hidden)
function log(...a) {
  const line = new Date().toISOString() + ' ' + a.join(' ');
  if (!APP) console.log(line);
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 256 * 1024) fs.renameSync(LOG_FILE, LOG_FILE + '.old');
    fs.appendFileSync(LOG_FILE, line + '\n');
  } catch (_) {}
}

// ------------------------------------------------------------------ prefs
const DEFAULT_PREFS = { edge: 'bottom', size: 230, mode: 'reserve', taskbar: false, hideFullscreen: true, fps: 24, performanceMode: 'adaptive', quietHud: true, startup: false };
let prefs = { ...DEFAULT_PREFS };
try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')) }; } catch (_) {}
function savePrefs() { try { fs.writeFileSync(PREFS_FILE, JSON.stringify(prefs, null, 2)); } catch (_) {} }
function sanitize(p) {
  const o = {};
  if (['top', 'bottom', 'left', 'right'].includes(p.edge)) o.edge = p.edge;
  if (Number.isFinite(+p.size)) o.size = Math.max(140, Math.min(480, Math.round(+p.size)));
  if (['reserve', 'float', 'normal'].includes(p.mode)) o.mode = p.mode;
  for (const k of ['taskbar', 'hideFullscreen', 'quietHud', 'startup']) if (typeof p[k] === 'boolean') o[k] = p[k];
  if ([15, 24, 30].includes(+p.fps)) o.fps = +p.fps;
  if (['consistent', 'adaptive', 'power'].includes(p.performanceMode)) o.performanceMode = p.performanceMode;
  return o;
}

// ------------------------------------------------------------------ CPU (per core, from os.cpus deltas)
let prevCpus = os.cpus();
function sampleCores() {
  const cur = os.cpus();
  const cores = cur.map((c, i) => {
    const p = prevCpus[i] ? prevCpus[i].times : c.times;
    const n = c.times;
    let tot = 0;
    for (const k of Object.keys(n)) tot += n[k] - p[k];
    const idle = n.idle - p.idle;
    return tot > 0 ? Math.max(0, Math.min(1, 1 - idle / tot)) : 0;
  });
  prevCpus = cur;
  return cores;
}

// ------------------------------------------------------------------ supervised child processes
// Each helper is restarted with backoff if it dies; all are killed on shutdown.
let shuttingDown = false;
function supervise(name, makeChild, onLine) {
  const h = { name, child: null, fails: 0, stop: false };
  const start = () => {
    if (shuttingDown || h.stop) return;
    let child;
    try { child = makeChild(); } catch (e) { log(name, 'spawn failed', e.message); return; }
    h.child = child;
    const born = Date.now();
    let buf = '';
    child.stdout?.on('data', (chunk) => {
      buf += chunk.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) onLine(line); }
    });
    child.stderr?.on('data', (d) => log(name, 'stderr', String(d).trim().slice(0, 300)));
    child.on('exit', (code) => {
      h.child = null;
      if (shuttingDown || h.stop) return;
      h.fails = Date.now() - born > 60000 ? 0 : h.fails + 1;
      const wait = Math.min(30000, 1000 * 2 ** h.fails);
      log(name, 'exited', code, '- restarting in', wait, 'ms');
      setTimeout(start, wait);
    });
  };
  h.start = start;
  start();
  return h;
}

// ------------------------------------------------------------------ probe (disk / net / gpu / procs)
let probeData = {};
let probeAlive = false;
let probe = null, agent = null;
const startProbe = () => supervise('probe',
  () => spawn('powershell.exe', [...PS, path.join(__dirname, 'probe.ps1'), APP ? '3000' : '2000', String(process.pid)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }),
  (line) => { if (!line.startsWith('{')) return; try { probeData = JSON.parse(line); probeData._at = Date.now(); probeAlive = true; } catch (_) {} });

// ------------------------------------------------------------------ sampling
let latest = null;
let lastOwnCpu = process.cpuUsage();
let lastOwnAt = process.hrtime.bigint();
function sample() {
  const cores = sampleCores();
  const avg = cores.reduce((a, b) => a + b, 0) / Math.max(1, cores.length);
  const total = os.totalmem();
  const free = os.freemem();
  const fresh = probeAlive && Date.now() - (probeData._at || 0) < 7000;
  const nowCpu = process.cpuUsage();
  const nowAt = process.hrtime.bigint();
  const usedUs = (nowCpu.user - lastOwnCpu.user) + (nowCpu.system - lastOwnCpu.system);
  const wallUs = Number(nowAt - lastOwnAt) / 1000;
  lastOwnCpu = nowCpu;
  lastOwnAt = nowAt;
  let cpu = avg;
  if (fresh && typeof probeData.cpuUtil === 'number') cpu = Math.min(100, probeData.cpuUtil) / 100;
  latest = {
    t: Date.now(), source: 'live', platform: process.platform, cpu, cores,
    ram: total > 0 ? (total - free) / total : 0,
    ramTotalGB: total / 1073741824,
    disk: fresh && typeof probeData.diskBusy === 'number' ? probeData.diskBusy / 100 : null,
    diskBps: fresh ? probeData.diskBps ?? null : null,
    netBps: fresh ? probeData.netBps ?? null : null,
    gpu: fresh && typeof probeData.gpu === 'number' ? probeData.gpu / 100 : null,
    procs: fresh ? probeData.procs ?? null : null,
    top: fresh ? probeData.top ?? null : null,
    diskFree: fresh ? probeData.diskFree ?? null : null,
    probe: fresh ? 'ok' : (WIN ? 'starting' : 'unsupported'),
    cost: { serverCore: wallUs > 0 ? usedUs / wallUs : 0, probeMs: fresh ? probeData.probeMs : null },
  };
  const payload = 'data: ' + JSON.stringify(latest) + '\n\n';
  for (const res of clients) { try { res.write(payload); } catch (_) {} }
}

// ------------------------------------------------------------------ app window (native borderless WebView2 shell)
let windowReady = false;
let fullscreenHidden = false;
let shellGaveUp = false;

function agentSend(line) { try { agent?.child?.stdin.write(line + '\n'); } catch (_) {} }
function agentConfig() {
  agentSend(`cfg ${prefs.edge} ${prefs.size} ${prefs.mode} ${prefs.taskbar ? 1 : 0} ${prefs.hideFullscreen ? 1 : 0}`);
}
const startAgent = () => {
  const h = supervise('shell',
    () => {
      windowReady = false;
      const c = spawn('powershell.exe', [...PS, path.join(__dirname, 'shell.ps1'), '-Url', `http://localhost:${PORT}/?embed=1`], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      c.on('exit', (code) => {
        // exit code 3: WebView2 runtime unavailable -> use the default browser instead
        if (code === 3 && !shuttingDown) { shellGaveUp = true; h.stop = true; log('WebView2 unavailable; opening default browser'); openBrowser(); }
      });
      setTimeout(agentConfig, 50);
      return c;
    },
    (line) => {
      if (line === 'ready') { windowReady = true; log('window ready'); }
      else if (line === 'closed') { log('window closed'); shutdown('window closed'); }
      else if (line.startsWith('fullscreen')) { fullscreenHidden = line.endsWith('1'); }
      else if (line.startsWith('log')) log('shell', line.slice(4));
    });
  return h;
};

function openBrowser() {
  if (!WIN) return;
  spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}/`], { detached: true, windowsHide: true, stdio: 'ignore' }).unref();
}

// ------------------------------------------------------------------ shortcuts (Start with Windows / desktop)
const VBS = path.join(ROOT, 'Core Defender.vbs');
function shortcut(where, create) {
  if (PORT !== 7777) return log(`shortcut ${where} skipped (development copy)`);
  if (!WIN) return;
  const q = (s) => s.replace(/'/g, "''");
  // Startup is a fixed per-user folder; the Desktop may be redirected (e.g. OneDrive), so ask Windows
  const dirExpr = where === 'startup' ? `[Environment]::GetFolderPath('Startup')` : `[Environment]::GetFolderPath('Desktop')`;
  if (!create) {
    spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Remove-Item -LiteralPath (Join-Path (${dirExpr}) 'Core Defender.lnk') -ErrorAction SilentlyContinue`], { windowsHide: true, stdio: 'ignore' });
    return;
  }
  // WScript.Shell can't save to non-ASCII paths (e.g. a localised Desktop), so build it in TEMP and move it
  const ps = `$t=Join-Path $env:TEMP 'core-defender-shortcut.lnk'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut($t); $s.TargetPath='wscript.exe'; $s.Arguments='"${q(VBS)}"'; $s.WorkingDirectory='${q(ROOT)}'; $s.IconLocation='shell32.dll,43'; $s.Description='Core Defender'; $s.Save(); Move-Item -LiteralPath $t -Destination (Join-Path (${dirExpr}) 'Core Defender.lnk') -Force`;
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, stdio: 'ignore' });
}

// ------------------------------------------------------------------ HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const clients = new Set();
let lastPerf = '';
function readBody(req, cb) {
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 200000) req.destroy(); });
  req.on('end', () => cb(body));
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
  res.end(obj === undefined ? '' : JSON.stringify(obj));
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  if (p === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    if (latest) res.write('data: ' + JSON.stringify(latest) + '\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (p === '/api/sample') return json(res, 200, latest || {});
  if (hr && hr.handle(req, res, url)) return;
  // the machine's day-by-day history (kept apart from the kingdom: a new kingdom keeps it)
  if (p === '/api/ledger') {
    if (req.method === 'GET') {
      fs.readFile(LEDGER_FILE, 'utf8', (err, data) => { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); res.end(err ? 'null' : data); });
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      return readBody(req, (body) => {
        try {
          const d = JSON.parse(body);
          let out = body;
          if (d && d.v === 2) {
            const now = Date.now();
            const cutoff = now - 5 * 3600 * 1000;
            const bucketCutoff = cutoff - 5 * 60 * 1000;
            const clean = {
              v: 2,
              updatedAt: now,
              buckets: Array.isArray(d.buckets) ? d.buckets.filter((b) => b && b.t >= bucketCutoff && b.t <= now + 300000).slice(-60) : [],
              peaks: Array.isArray(d.peaks) ? d.peaks.filter((p) => p && p.t >= cutoff && p.t <= now + 60000).slice(-30) : [],
              ev: Array.isArray(d.ev) ? d.ev.filter((e) => Array.isArray(e) && e[0] >= cutoff && e[0] <= now + 60000).slice(-160) : [],
            };
            out = JSON.stringify(clean);
          }
          fs.promises && atomicWrite(LEDGER_FILE, out, false);
          json(res, 204);
        }
        catch (_) { json(res, 400); }
      });
    }
  }
  // the photo album: small snapshots of the kingdom, kept apart from the save (24 at most)
  if (p === '/api/album') {
    const readAlbum = () => { try { const a = JSON.parse(fs.readFileSync(ALBUM_FILE, 'utf8')); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
    const writeAlbum = (a) => { fs.writeFileSync(ALBUM_FILE + '.tmp', JSON.stringify(a)); fs.renameSync(ALBUM_FILE + '.tmp', ALBUM_FILE); };
    if (req.method === 'GET') return json(res, 200, readAlbum());
    if (req.method === 'POST') {
      return readBody(req, (body) => {
        try {
          const ph = JSON.parse(body);
          if (typeof ph.img !== 'string' || !ph.img.startsWith('data:image/jpeg;base64,') || ph.img.length > 150000) return json(res, 400);
          const a = readAlbum();
          // keep the newest, but never drop a starred photo to make room
          a.push({ id: Date.now(), at: Date.now(), img: ph.img, cap: String(ph.cap || '').slice(0, 160), by: String(ph.by || '').slice(0, 40), star: false });
          while (a.length > ALBUM_MAX) { const i = a.findIndex((x) => !x.star); a.splice(i < 0 ? 0 : i, 1); }
          writeAlbum(a); json(res, 200, { n: a.length });
        } catch (_) { json(res, 400); }
      });
    }
    if (req.method === 'PATCH' || req.method === 'DELETE') {
      return readBody(req, (body) => {
        try {
          const q = JSON.parse(body || '{}'), a = readAlbum(), i = a.findIndex((x) => x.id === q.id);
          if (i < 0) return json(res, 404);
          if (req.method === 'DELETE') a.splice(i, 1); else a[i].star = !!q.star;
          writeAlbum(a); json(res, 204);
        } catch (_) { json(res, 400); }
      });
    }
  }
  if (p === '/api/save') {
    if (req.method === 'GET') {
      fs.readFile(SAVE_FILE, 'utf8', (err, data) => {
        if (!err && data) {
          try { JSON.parse(data); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); return res.end(data); } catch (_) {}
        }
        fs.readFile(SAVE_FILE + '.bak', 'utf8', (err2, bak) => {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
          res.end(!err2 && bak ? bak : 'null');
        });
      });
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      return readBody(req, (body) => {
        try {
          const d = JSON.parse(body);
          if (!d || d.v !== 1 || !d.res || typeof d.res !== 'object') return json(res, 400);
          atomicWrite(SAVE_FILE, body, true);
          json(res, 204);
        }
        catch (_) { json(res, 400); }
      });
    }
    if (req.method === 'DELETE') {
      fs.unlink(SAVE_FILE, () => {});
      fs.unlink(SAVE_FILE + '.bak', () => {});
      return json(res, 204);
    }
  }
  if (p === '/api/prefs') {
    if (req.method === 'GET') return json(res, 200, { ...prefs, app: APP && WIN, windowReady });
    return readBody(req, (body) => {
      let inc = {};
      try { inc = sanitize(JSON.parse(body)); } catch (_) { return json(res, 400); }
      const before = { ...prefs };
      prefs = { ...prefs, ...inc };
      savePrefs();
      if (before.startup !== prefs.startup) shortcut('startup', prefs.startup);
      agentConfig();
      const msg = 'event: prefs\ndata: ' + JSON.stringify(prefs) + '\n\n';
      for (const c of clients) { try { c.write(msg); } catch (_) {} }
      json(res, 200, prefs);
    });
  }
  if (p === '/api/perf' && req.method === 'POST') { return readBody(req, (b) => { lastPerf = b.slice(0, 300); json(res, 204); }); }
  if (p === '/api/perf') return json(res, 200, lastPerf ? JSON.parse(lastPerf) : {});
  if (p === '/api/window' && req.method === 'POST') {
    return readBody(req, (body) => {
      let c = {};
      try { c = JSON.parse(body); } catch (_) {}
      if (c.op === 'expand') agentSend(`expand ${Math.max(0, Math.min(900, Math.round(+c.px || 0)))}`);
      else if (c.op === 'show') { if (windowReady) agentSend('show'); else openBrowser(); }
      // local scripting/testing: drive the page (open the Almanac on a tab, switch language)
      else if (c.op === 'ui') { const msg = 'event: ui' + String.fromCharCode(10) + 'data: ' + JSON.stringify(c) + String.fromCharCode(10, 10); for (const r of clients) { try { r.write(msg); } catch (_) {} } }
      else if (c.op === 'desktopShortcut') shortcut('desktop', true);
      else if (c.op === 'quit') { json(res, 204); setTimeout(() => shutdown('quit from app'), 150); return; }
      json(res, 204);
    });
  }
  let f = decodeURIComponent(p);
  if (f === '/') f = '/index.html';
  const file = path.normalize(path.join(PUB, f));
  if (!file.startsWith(PUB)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ------------------------------------------------------------------ lifecycle
function shutdown(why) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('shutting down:', why);
  for (const res of clients) { try { res.end(); } catch (_) {} }
  if (agent?.child) { agentSend('close'); try { agent.child.stdin.end(); } catch (_) {} }
  try { probe?.child?.kill(); } catch (_) {}
  try { hr?.stop(); } catch (_) {}
  setTimeout(() => {
    try { agent?.child?.kill(); } catch (_) {}
    setTimeout(() => process.exit(0), 400);
  }, 700);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (e) => log('uncaught', e.stack || e.message));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    // already running: ask that instance to show its window, then leave
    const req = http.request({ host: '127.0.0.1', port: PORT, path: '/api/window', method: 'POST', headers: { 'Content-Type': 'application/json' } }, () => process.exit(0));
    req.on('error', () => process.exit(1));
    req.end(JSON.stringify({ op: 'show' }));
    return;
  }
  log('server error', e.message);
});
setInterval(sample, 1000);
setTimeout(sample, 300);
hr = require('./hr')({ PORT, PS, dir: __dirname, log, WIN, rootPid: process.pid });
server.listen(PORT, '127.0.0.1', () => {
  log(`CORE DEFENDER running at http://localhost:${PORT}` + (APP ? ' (app mode)' : ''));
  if (WIN) probe = startProbe();
  if (APP && WIN) agent = startAgent();
  else if (APP) openBrowser();
  else if (process.argv.includes('--open')) openBrowser();
});
