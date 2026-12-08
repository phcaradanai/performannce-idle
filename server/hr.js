// CORE DEFENDER HR Center backend: a verified process list and a careful end-task.
//  * a lazy PowerShell daemon (procs.ps1) does the Windows work and is stopped when idle
//  * every /api/hr/* route is guarded: exact Host, same-origin only, a per-run token in a custom header
//    (which forces a CORS preflight that this server never answers), JSON bodies only
//  * what may be ended is decided in the daemon on every call; nothing the page sends is trusted
//  * nothing here is ever written to the save, the ledger or the album
'use strict';
const { spawn } = require('child_process');
const crypto = require('crypto');
const path = require('path');

module.exports = function createHR({ PORT, PS, dir, log, WIN, rootPid }) {
  const TOKEN = crypto.randomBytes(24).toString('hex');
  let child = null, ready = null, fatal = false, seq = 0, buf = '';
  const pending = new Map();
  let snap = null, snapAt = 0, snapping = null, lastUse = 0, busy = false;

  function stopChild() {
    const c = child;
    if (!c) return;
    child = null; ready = null;
    for (const [, p] of pending) { clearTimeout(p.timer); p.reject(new Error('stopped')); }
    pending.clear();
    try { c.stdin.end(); } catch (_) {}
    setTimeout(() => { try { c.kill(); } catch (_) {} }, 1500);
  }
  function start() {
    if (child) return ready;
    buf = '';
    const c = spawn('powershell.exe', [...PS, path.join(dir, 'procs.ps1'), String(rootPid)], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    child = c;
    ready = new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('daemon start timeout')), 20000);
      c.__ready = (ok, err) => { clearTimeout(t); ok ? resolve() : reject(err); };
    });
    ready.catch(() => {});
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        let m; try { m = JSON.parse(line); } catch (_) { continue; }
        if (m.ready) { c.__ready(true); continue; }
        if (m.fatal) { fatal = true; c.__ready(false, new Error(m.fatal)); continue; }
        const p = pending.get(m.id);
        if (p) { pending.delete(m.id); clearTimeout(p.timer); p.resolve(m); }
      }
    });
    c.stderr.on('data', () => {});
    c.on('exit', () => { if (child === c) { child = null; ready = null; for (const [, p] of pending) { clearTimeout(p.timer); p.reject(new Error('daemon exited')); } pending.clear(); } });
    return ready;
  }
  async function ask(msg, ms) {
    await start();
    const c = child;
    if (!c) throw new Error('no daemon');
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('timeout')); }, ms);
      pending.set(id, { resolve, reject, timer });
      try { c.stdin.write(JSON.stringify({ ...msg, id }) + '\n'); } catch (e) { pending.delete(id); clearTimeout(timer); reject(e); }
    });
  }
  async function snapshot(maxAge) {
    lastUse = Date.now();
    if (snap && Date.now() - snapAt < maxAge) return snap;
    if (snapping) return snapping;
    snapping = ask({ op: 'snap' }, 12000).then((m) => {
      if (!m.snap) throw new Error('bad snapshot');
      // Core Defender's own processes are not part of the kingdom's population
      m.snap.rows = m.snap.rows.filter((r) => r[10] !== 'self' && r[0] !== process.pid);
      snap = m.snap; snapAt = Date.now(); return snap;
    }).finally(() => { snapping = null; });
    return snapping;
  }

  // ---- request guard
  const hostOk = (h) => h === `localhost:${PORT}` || h === `127.0.0.1:${PORT}`;
  function tokenOk(t) {
    if (typeof t !== 'string' || t.length !== TOKEN.length) return false;
    return crypto.timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN));
  }
  function guard(req, res, { token, json }) {
    const h = req.headers;
    const origin = h.origin;
    const bad = !hostOk(h.host)
      || (origin && origin !== `http://${h.host}`)
      || (h['sec-fetch-site'] && !['same-origin', 'none'].includes(h['sec-fetch-site']))
      || (token && !tokenOk(h['x-cd-token']))
      || (json && !/^application\/json\b/i.test(h['content-type'] || ''));
    if (bad) { reply(res, 403, { error: 'forbidden' }); return false; }
    return true;
  }
  function reply(res, code, obj) {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(obj));
  }
  function body(req, cb) {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 20000) req.destroy(); });
    req.on('end', () => cb(b));
  }

  function handle(req, res, url) {
    const p = url.pathname;
    if (!p.startsWith('/api/hr/')) return false;
    if (p === '/api/hr/session' && req.method === 'GET') {
      if (!guard(req, res, {})) return true;
      reply(res, 200, { token: TOKEN, available: WIN && !fatal });
      return true;
    }
    if (!WIN || fatal) { if (guard(req, res, { token: true })) reply(res, 501, { error: 'unsupported' }); return true; }
    if (p === '/api/hr/processes' && req.method === 'GET') {
      if (!guard(req, res, { token: true })) return true;
      snapshot(url.searchParams.get('fresh') ? 1200 : 6000).then((s) => reply(res, 200, s)).catch(() => reply(res, 503, { error: 'unavailable' }));
      return true;
    }
    if (p === '/api/hr/end' && req.method === 'POST') {
      if (!guard(req, res, { token: true, json: true })) return true;
      body(req, async (raw) => {
        let q; try { q = JSON.parse(raw); } catch (_) { return reply(res, 400, { error: 'bad json' }); }
        const mode = q.mode === 'force' ? 'force' : q.mode === 'close' ? 'close' : null;
        const list = Array.isArray(q.targets) ? q.targets : null;
        if (!mode || !list || !list.length || list.length > 64) return reply(res, 400, { error: 'bad request' });
        const targets = [];
        for (const t of list) {
          const pid = Number(t && t.pid);
          if (!Number.isInteger(pid) || pid <= 4 || pid === process.pid || typeof t.start !== 'string' || !/^\d{10,19}$/.test(t.start) || typeof t.name !== 'string' || !t.name || t.name.length > 260) return reply(res, 400, { error: 'bad target' });
          targets.push({ pid, start: t.start, name: t.name });
        }
        if (busy) return reply(res, 409, { error: 'busy' });
        busy = true; lastUse = Date.now();
        const results = [];
        try {
          for (const t of targets) {
            let status = 'error';
            try { status = (await ask({ op: 'end', mode, pid: t.pid, start: t.start, name: t.name }, 15000)).status || 'error'; } catch (_) {}
            log('hr end', mode, 'pid', t.pid, status);
            results.push({ pid: t.pid, status });
          }
        } finally { busy = false; snap = null; }
        reply(res, 200, { results });
      });
      return true;
    }
    // "switch to this app": candidates are tried in order until one window really comes forward. Nothing is closed or ended.
    if (p === '/api/hr/focus' && req.method === 'POST') {
      if (!guard(req, res, { token: true, json: true })) return true;
      body(req, async (raw) => {
        let q; try { q = JSON.parse(raw); } catch (_) { return reply(res, 400, { error: 'bad json' }); }
        const list = Array.isArray(q.targets) ? q.targets : null;
        if (!list || !list.length || list.length > 12) return reply(res, 400, { error: 'bad request' });
        const targets = [];
        for (const t of list) {
          const pid = Number(t && t.pid);
          if (!Number.isInteger(pid) || pid <= 4 || typeof t.start !== 'string' || !/^\d{10,19}$/.test(t.start) || typeof t.name !== 'string' || !t.name || t.name.length > 260) return reply(res, 400, { error: 'bad target' });
          targets.push({ pid, start: t.start, name: t.name });
        }
        lastUse = Date.now();
        let best = 'nowindow', pid = 0;
        for (const t of targets) {
          let status = 'error';
          try { status = (await ask({ op: 'focus', pid: t.pid, start: t.start, name: t.name }, 8000)).status || 'error'; } catch (_) {}
          if (status === 'focused') { best = status; pid = t.pid; break; }
          if (status === 'flashed' && best !== 'focused') { best = status; pid = t.pid; }
          else if (best === 'nowindow' && status !== 'nowindow') best = status;   // the first real reason (gone, mismatch, denied, error) beats "no window"
        }
        log('hr focus', best, pid ? 'pid ' + pid : '');
        reply(res, 200, { status: best, pid });
      });
      return true;
    }
    reply(res, 404, { error: 'not found' });
    return true;
  }

  // stop the daemon when nobody has used the HR Center for a while
  const idle = setInterval(() => { if (child && Date.now() - lastUse > 75000) stopChild(); }, 15000);
  idle.unref();
  return { handle, stop: stopChild };
};
