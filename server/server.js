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
const { randomUUID } = require('crypto');
const saveFormat = import('../public/js/save-format.mjs');

const PORT = Number(process.env.PORT) || 7777;
const ROOT = path.join(__dirname, '..');
const PUB = path.join(ROOT, 'public');
// a second copy on another port (development) keeps its own save
// Everything personal (save, chronicle, photos, preferences, log) lives in one data folder. An installed copy sets
// CORE_DEFENDER_DATA to %LOCALAPPDATA%\CoreDefender\data so updates and uninstalls never touch it; a development
// checkout keeps its files beside the server.
const VERSION = '0.9.0-beta.4';
const DATA = process.env.CORE_DEFENDER_DATA ? path.resolve(process.env.CORE_DEFENDER_DATA) : __dirname;
try { fs.mkdirSync(DATA, { recursive: true }); } catch (_) {}
const SAVE_FILE = path.join(DATA, PORT === 7777 ? 'save.json' : `save-${PORT}.json`);
const LEDGER_FILE = path.join(DATA, PORT === 7777 ? 'ledger.json' : `ledger-${PORT}.json`);
const PREFS_FILE = path.join(DATA, PORT === 7777 ? 'prefs.json' : `prefs-${PORT}.json`);
const ALBUM_FILE = path.join(DATA, PORT === 7777 ? 'album.json' : `album-${PORT}.json`);
const ALBUM_MAX = 24;
const LOG_FILE = path.join(DATA, 'core-defender.log');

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
const flushWrites = () => Promise.allSettled([...writeQueues.values()]);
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
const DEFAULT_PREFS = { edge: 'bottom', size: 230, mode: 'reserve', taskbar: false, hideFullscreen: true, fps: 24, performanceMode: 'adaptive', quietHud: true, startup: false, pins: [] };
let prefs = { ...DEFAULT_PREFS };
try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')) }; } catch (_) {}
function savePrefs() { atomicWrite(PREFS_FILE, JSON.stringify(prefs, null, 2), false); }
function sanitize(p) {
  const o = {};
  if (['top', 'bottom', 'left', 'right'].includes(p.edge)) o.edge = p.edge;
  if (Number.isFinite(+p.size)) o.size = Math.max(140, Math.min(480, Math.round(+p.size)));
  if (['reserve', 'float', 'normal'].includes(p.mode)) o.mode = p.mode;
  for (const k of ['taskbar', 'hideFullscreen', 'quietHud', 'startup']) if (typeof p[k] === 'boolean') o[k] = p[k];
  if ([15, 24, 30].includes(+p.fps)) o.fps = +p.fps;
  if (['consistent', 'adaptive', 'power'].includes(p.performanceMode)) o.performanceMode = p.performanceMode;
  // Pinned apps (the Task Manager's houses). The one place an app name is ever stored, and only because the player pinned it:
  // a lower-case image name (the roster's group key) and its display label, six at most (one per house), plain characters only.
  // `slot` is the house the app lives in (0-5), so unpinning one app never makes the others hop to different houses.
  if (Array.isArray(p.pins)) {
    const seen = new Set(), taken = new Set(), list = [];
    for (const v of p.pins.slice(0, 24)) {
      const key = String((v && v.key) || '').toLowerCase().trim();
      const app = String((v && v.app) || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').trim().slice(0, 40);
      if (!/^\*?[a-z0-9][a-z0-9 ._+()-]{0,63}$/.test(key) || seen.has(key) || list.length >= 6) continue;
      seen.add(key);
      let slot = Number.isInteger(v.slot) && v.slot >= 0 && v.slot < 6 && !taken.has(v.slot) ? v.slot : -1;
      if (slot >= 0) taken.add(slot);
      list.push({ key, app: app || key, slot, metric: v.metric === 'ram' ? 'ram' : 'cpu' });   // what the house's chimney and lamps follow
    }
    for (const e of list) if (e.slot < 0) { let s = 0; while (taken.has(s)) s++; e.slot = s; taken.add(s); }
    o.pins = list;
  }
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
let showcase = false;

function agentSend(line) { try { agent?.child?.stdin.write(line + '\n'); } catch (_) {} }
function agentConfig() {
  agentSend(`cfg ${showcase ? 'showcase' : prefs.edge} ${prefs.size} ${prefs.mode} ${prefs.taskbar ? 1 : 0} ${prefs.hideFullscreen ? 1 : 0}`);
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
  // the shortcut starts the same launcher script that started this copy
  const L = process.env.CORE_DEFENDER_LAUNCHER;
  const lnkVbs = L || VBS, ico = path.join(ROOT, 'assets', 'core-defender.ico');
  const target = `$s.TargetPath='wscript.exe'; $s.Arguments='"${q(lnkVbs)}"'; $s.WorkingDirectory='${q(path.dirname(lnkVbs))}'; $s.IconLocation='${fs.existsSync(ico) ? q(ico) : 'shell32.dll,43'}';`;
  const ps = `$t=Join-Path $env:TEMP 'core-defender-shortcut.lnk'; $s=(New-Object -ComObject WScript.Shell).CreateShortcut($t); ${target} $s.Description='Core Defender'; $s.Save(); Move-Item -LiteralPath $t -Destination (Join-Path (${dirExpr}) 'Core Defender.lnk') -Force`;
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, stdio: 'ignore' });
}

// ------------------------------------------------------------------ HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const clients = new Set();
let lastPerf = '';
let quitRequested = false;
function readBody(req, cb, max = 400000) {
  let body = '', dead = false;
  req.on('data', (c) => { if (dead) return; body += c; if (body.length > max) { dead = true; req.destroy(); } });
  req.on('end', () => { if (!dead) cb(body); });
  req.on('error', () => {});
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
  res.end(obj === undefined ? '' : JSON.stringify(obj));
}
// The server listens on loopback only, but any web page the user visits can still aim a request at it (or, through
// DNS rebinding, read from it). Every request must therefore name this server as its Host, and a browser request must
// come from this server's own pages. Tools without an Origin header (curl, the installer) are local processes and
// can already do anything the user can.
const hostOk = (h) => h === `localhost:${PORT}` || h === `127.0.0.1:${PORT}`;
function allowed(req) {
  const h = req.headers;
  if (!hostOk(h.host)) return false;
  if (h.origin && h.origin !== `http://${h.host}`) return false;
  const site = h['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

const TRANSFER_LIMIT = 1024 * 1024;
let importing = false, importedAt = 0, importEpoch = null;

async function legacySaves() {
  const { parseTransfer } = await saveFormat;
  const home = os.homedir();
  const roots = [path.dirname(ROOT), ROOT, DATA, process.cwd(), path.join(DATA, 'legacy-import')];
  for (const base of [home, process.env.OneDrive].filter(Boolean)) {
    roots.push(...['Desktop','Documents','Downloads','เดสก์ท็อป','เอกสาร'].map(name => path.join(base, name)));
  }
  if (process.env.LOCALAPPDATA) {
    roots.push(...['Core Defender','CoreDefender','Programs/Core Defender'].map(name => path.join(process.env.LOCALAPPDATA, name)));
  }
  const folders = new Set(roots.map(dir => path.resolve(dir)));
  for (const root of [...folders]) {
    if (root === path.resolve(DATA) || root === process.cwd()) continue;
    const items = await fs.promises.readdir(root, { withFileTypes: true }).catch(() => []);
    for (const item of items.filter(e => e.isDirectory()).slice(0, 100)) folders.add(path.join(root, item.name));
  }
  const found = [];
  const seen = new Set();
  for (const root of folders) for (const dir of [root, path.join(root, 'server'), path.join(root, 'app/server')]) {
    const file = path.join(dir, 'save.json');
    if (dir === path.resolve(DATA) || seen.has(file)) continue;
    seen.add(file);
    try {
      const stat = await fs.promises.stat(file);
      if (!stat.isFile() || stat.size > TRANSFER_LIMIT) continue;
      const { save } = parseTransfer(JSON.parse(await fs.promises.readFile(file, 'utf8')));
      const win = await fs.promises.readFile(path.join(dir, 'prefs.json'), 'utf8')
        .then(raw => JSON.parse(raw), () => ({})).catch(() => ({}));
      found.push({ label: dir, modified: save.savedAt || stat.mtimeMs,
        bundle: { format: 'core-defender-save', version: 1, kingdom: save, window: win } });
    } catch (_) {}
  }
  return found.sort((a, b) => b.modified - a.modified).slice(0, 8);
}

async function importKingdom(body, res) {
  if (importing) return json(res, 409);
  let transfer, incoming;
  try {
    const { parseTransfer } = await saveFormat;
    incoming = JSON.parse(body);
    transfer = parseTransfer(incoming.transfer);
  } catch (_) { return json(res, 400); }
  if (importing) return json(res, 409);
  importing = true;
  const temporary = SAVE_FILE + '.' + randomUUID() + '.tmp';
  try {
    await flushWrites();
    const backup = path.join(DATA, 'save-backups', new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID());
    await fs.promises.mkdir(backup, { recursive: true });
    for (const file of [SAVE_FILE, SAVE_FILE + '.bak', PREFS_FILE, LEDGER_FILE, ALBUM_FILE]) {
      try { await fs.promises.copyFile(file, path.join(backup, path.basename(file))); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (incoming.previous) await fs.promises.writeFile(path.join(backup, 'browser-save.json'), JSON.stringify(incoming.previous), { flag: 'wx' });
    const stamp = Date.now();
    const saved = { ...transfer.save, savedAt: stamp, importEpoch: randomUUID() };
    await fs.promises.writeFile(temporary, JSON.stringify(saved), { flag: 'wx' });
    await fs.promises.rename(temporary, SAVE_FILE);
    importedAt = stamp;
    importEpoch = saved.importEpoch;
    prefs = { ...prefs, ...sanitize(transfer.prefs) };
    savePrefs();
    agentConfig();
    await flushWrites();
    json(res, 200, saved);
    const event = 'event: ui\ndata: {"saveImported":true}\n\n';
    for (const client of clients) client.write(event);
  } catch (error) {
    log('Save import failed:', error.message);
    json(res, 500);
  } finally {
    importing = false;
    await fs.promises.unlink(temporary).catch(() => {});
  }
}

const server = http.createServer((req, res) => {
  if (!allowed(req)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end('Forbidden'); return; }
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (_) { res.writeHead(400); res.end(); return; }
  const p = url.pathname;
  if (p === '/api/ping') return json(res, 200, { app: 'core-defender', version: VERSION, pid: process.pid });
  if (p === '/api/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    if (latest) res.write('data: ' + JSON.stringify(latest) + '\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (p === '/api/sample') return json(res, 200, latest || {});
  // Visual Lab model workspace: write an existing rigged model file back. Dev-only (CD_LAB_WRITE=1), existing files under
  // public/js/models only, data-only modules only; never touches saves or any other file.
  if (p === '/api/lab/model' && req.method === 'POST') {
    if (process.env.CD_LAB_WRITE !== '1' || req.headers['x-cd-lab'] !== '1') return json(res, 403);
    return readBody(req, (body) => {
      try {
        const { id, text } = JSON.parse(body);
        if (!/^[A-Za-z][A-Za-z0-9_]{1,40}$/.test(id) || typeof text !== 'string' || text.length > 400000) return json(res, 400);
        const file = path.join(__dirname, '..', 'public', 'js', 'models', id + '.js');
        if (!fs.existsSync(file) || !/^\/\/[^\n]*\nexport default \{[\s\S]*\};\n$/.test(text) || /\b(import|require|function|eval)\b|=>|`/.test(text.slice(text.indexOf('\n')))) return json(res, 400);
        atomicWrite(file, text, false);
        json(res, 200, { ok: true });
      } catch (_) { json(res, 400); }
    });
  }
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
          if (!d || d.v !== 2) return json(res, 400);   // only the bounded v2 chronicle is ever stored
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
    const writeAlbum = (a) => { atomicWrite(ALBUM_FILE, JSON.stringify(a), false); };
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
  if (p === '/api/save/legacy' && req.method === 'GET') {
    return legacySaves().then(list => json(res, 200, list), () => json(res, 500));
  }
  if (p === '/api/save/import' && req.method === 'POST') {
    return readBody(req, body => importKingdom(body, res), 2 * TRANSFER_LIMIT);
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
          if (importing || (importedAt && (d.importEpoch !== importEpoch || (d.savedAt || 0) < importedAt))) return json(res, 409);
          atomicWrite(SAVE_FILE, body, true);
          json(res, 204);
        }
        catch (_) { json(res, 400); }
      });
    }
    if (req.method === 'DELETE') {
      importedAt = 0; importEpoch = null;
      fs.unlink(SAVE_FILE, () => {});
      fs.unlink(SAVE_FILE + '.bak', () => {});
      return json(res, 204);
    }
  }
  if (p === '/api/prefs') {
    if (req.method === 'GET') return json(res, 200, { ...prefs, app: APP && WIN, windowReady, showcase });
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
  if (p === '/api/perf') { let o = {}; try { o = lastPerf ? JSON.parse(lastPerf) : {}; } catch (_) {} return json(res, 200, o); }
  if (p === '/api/window' && req.method === 'POST') {
    return readBody(req, (body) => {
      let c = {};
      try { c = JSON.parse(body); } catch (_) {}
      if (c.op === 'expand') agentSend(`expand ${Math.max(0, Math.min(900, Math.round(+c.px || 0)))}`);
      else if (c.op === 'show') { if (windowReady) agentSend('show'); else openBrowser(); }
      else if (c.op === 'showcase') {
        if (!allowed(req)) return json(res, 403);
        if (!agent?.child || !windowReady || typeof c.on !== 'boolean') return json(res, 409);
        showcase = c.on;
        agentSend('expand 0');
        agentConfig();
        return json(res, 200, { showcase });
      }
      // local scripting/testing: drive the page (open the Almanac on a tab, switch language)
      else if (c.op === 'ui') { const msg = 'event: ui' + String.fromCharCode(10) + 'data: ' + JSON.stringify(c) + String.fromCharCode(10, 10); for (const r of clients) { try { r.write(msg); } catch (_) {} } }
      else if (c.op === 'desktopShortcut') shortcut('desktop', true);
      else if (c.op === 'quit') {
        json(res, 204);
        if (!quitRequested) {
          quitRequested = true;
          // Give the dock time to send its current save while its page is still running.
          for (const client of clients) client.write('event: ui\ndata: {"saveForQuit":true}\n\n');
          setTimeout(() => shutdown('quit from app'), clients.size ? 600 : 0);
        }
        return;
      }
      json(res, 204);
    });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let f;
  try { f = decodeURIComponent(p); } catch (_) { res.writeHead(400); res.end(); return; }
  if (f === '/') f = '/index.html';
  if (f.includes('\0')) { res.writeHead(400); res.end(); return; }
  const file = path.normalize(path.join(PUB, f));
  if (file !== PUB && !file.startsWith(PUB + path.sep)) { res.writeHead(403); res.end(); return; }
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
    // let any save still being written finish before the process ends
    Promise.race([flushWrites(), new Promise((r) => setTimeout(r, 2500))]).then(() => setTimeout(() => process.exit(0), 150));
  }, 700);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (e) => log('uncaught', e.stack || e.message));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    // already running: make sure it is really us, ask it to show its window, then leave
    const ping = http.get({ host: '127.0.0.1', port: PORT, path: '/api/ping', timeout: 2500 }, (r) => {
      let b = '';
      r.on('data', (c) => { b += c; });
      r.on('end', () => {
        let ours = false;
        try { ours = JSON.parse(b).app === 'core-defender'; } catch (_) {}
        if (!ours) { log(`port ${PORT} is used by another program`); process.exit(2); }
        const req = http.request({ host: '127.0.0.1', port: PORT, path: '/api/window', method: 'POST', headers: { 'Content-Type': 'application/json' } }, () => process.exit(0));
        req.on('error', () => process.exit(1));
        req.end(JSON.stringify({ op: 'show' }));
      });
    });
    ping.on('error', () => process.exit(1));
    ping.on('timeout', () => { ping.destroy(); });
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
