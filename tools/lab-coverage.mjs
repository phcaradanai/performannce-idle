// Visual Lab coverage check: can every visual the game draws be found, opened and rendered in the Lab?
//
//   node tools/lab-coverage.mjs [base] [--quick]
// --quick checks the catalog, painters, world placement and event triggers
// without waiting for each event's live shot to change. Default base: http://localhost:7788.
//
// It opens two sealed Lab frames in headless Chrome, a horizontal dock (side view) and a vertical dock (top view), and runs
// LAB.assets.coverage() in each (public/js/lab-assets.js). Checked there:
//   1. every catalog entry is found by searching its own name;
//   2. every still and every one of its states (upgrade levels, styles, coats) paints visible pixels with the real painter;
//   3. every event entry's trigger runs;
//   4. every entry with a place in the scene is on screen once revealed (conditions and sandbox state applied);
//   5. every painter the game exports (draw*, *Sprite) belongs to an entry, or is listed as not an asset, with the reason;
//   6. everything the renderer draws in the scene, in every province, summer and winter, day and night, belongs to an entry.
// Exits 1 and lists the gaps when anything fails, so a new asset without a working Lab entry is flagged.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const BASE = args.find((arg) => !arg.startsWith('--')) || process.env.LAB_BASE || 'http://localhost:7788';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9300 + Math.floor(Math.random() * 400);
const prof = resolve(tmpdir(), 'cd-cover-' + PORT);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FRAMES = [
  // the render check (trigger each event and watch the frame change) takes minutes: it runs in full in the first dock, and
  // the second re-checks only what the first could not show (an aurora needs more sky than a 230 px strip has)
  { name: 'bottom dock 1600×230 (side view)', w: 1600, h: 230, url: '/index.html?lab=1&embed=1&edge=bottom&art=classic', render: true },
  { name: 'left dock 330×800 (top view)', w: 330, h: 800, url: '/index.html?lab=1&embed=1&edge=left&art=classic', render: 'retry' },
  { name: 'showcase 1280×720', w: 1280, h: 720, url: '/index.html?lab=1&embed=1&edge=showcase&art=classic', render: 'retry', fallback: true },
];

let code = 0;
try {
  let t = null;
  for (let i = 0; i < 60 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch {} if (!t) await sleep(250); }
  if (!t) throw new Error('chrome did not start (set CHROME to its path)');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0; const wait = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
  const send = (method, params = {}) => new Promise((r, j) => { const id = ++seq; wait.set(id, (m) => (m.error ? j(new Error(method + ': ' + m.error.message)) : r(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  const all = new Set(), off = [];
  let retry = [];   // ids the first dock could not show rendering
  let deferred = [];   // fullscreen-only scenery (Lantern Vale): the docks skip it and the showcase frame proves it
  let last = null;
  for (let fi = 0, tries = 0; fi < FRAMES.length; fi++) {
    const f = FRAMES[fi];
    if (f.fallback && !retry.length && !deferred.length) break;
    await send('Emulation.setDeviceMetricsOverride', { width: f.w, height: f.h, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: BASE + f.url });
    let ok = false;
    for (let i = 0; i < 80 && !ok; i++) { await sleep(250); ok = await ev('!!window.LAB?.assets').catch(() => false); }
    if (!ok) throw new Error('the Lab frame did not start at ' + BASE + f.url + ' (is the dev server running?)');
    await sleep(1500);
    // page errors are collected and printed with a failure (a render that throws stops drawing)
    await ev("window.__labErrs = []; addEventListener('error', (e) => __labErrs.push(e.message + ' @ ' + e.filename + ':' + e.lineno)); { const oe = console.error; console.error = (...a) => { __labErrs.push(a.map((x) => String(x && x.stack || x)).join(' ').slice(0, 300)); oe(...a); }; } true");
    const opt = quick || (f.render === 'retry' && !retry.length) ? { render: false }
      : f.render === 'retry' ? { renderOnly: retry } : { render: true };
    const r = await ev('LAB.assets.coverage(' + JSON.stringify(opt) + ')');
    const errs = await ev('[...new Set(window.__labErrs)].slice(0, 6)');
    // a headless frame that stopped drawing (no page error, nothing traced) is run once more before it counts
    if (!r.ok && !errs.length && r.problems.some((p) => p.startsWith('scene trace')) && !tries++) { console.log('\n' + f.name + ': the headless frame stopped drawing; running it again'); fi--; continue; }
    tries = 0;
    const cats = Object.entries(r.byCat).map(([k, n]) => k + ' ' + n).join(', ');
    // a render failure in the first dock is held back until the second dock has tried it
    const held = new Set(fi < FRAMES.length - 1 ? r.renderFailed || [] : []), isHeld = (p) => [...held].some((id) => p.startsWith(id + ': '));
    const failed = r.problems.some((p) => !isHeld(p)) || r.unchecked?.length > 0;
    console.log(`\n${f.name}: ${failed ? 'FAIL' : 'PASS'} · ${r.entries} entries (${cats})`);
    const v = r.verified || {}, always = r.alwaysOn || [];
    console.log(`  proven to render: ${r.verifiedTotal}/${r.entries} (painter ${v.still || 0} · drawn in the live scene ${v.scene || 0} · triggered and seen ${v.event || 0} · conditions applied and seen ${v.condition || 0}) · always-on layers, checked by eye: ${always.length}`);
    if (f.render === true) last = { total: r.verifiedTotal, entries: r.entries, always: always.length };
    if (f.render === true) retry = [...held];
    else if (f.render === 'retry' && retry.length) {
      const still = new Set(r.renderFailed || []), shown = retry.filter((id) => !still.has(id));
      console.log(`  re-checked here: ${retry.length} earlier frames could not show; ${shown.length} rendered here${shown.length ? ' (' + shown.join(', ') + ')' : ''}`);
      if (last) last.total += shown.length;
      retry = [...held];
    }
    console.log(`  ${r.variants} stills and states rendered · ${r.inScene || 0} placed and found in the live scene · ${r.traced || 0} scene tokens traced · ${r.allowlisted.length} painters listed as not assets · ${(r.ms / 1000).toFixed(1)} s`);
    for (const p of r.problems) {
      if (isHeld(p)) { console.log('  … ' + p + ' (re-checked in the next dock)'); continue; }
      console.log('  ✗ ' + p); all.add(p);
    }
    if (f.fallback) deferred = []; else deferred = r.fullscreenOnly || [];
    off.push(new Set(r.offScreen || []));
    if (r.offScreen?.length) console.log('  (outside this dock: ' + r.offScreen.join(', ') + ')');
    if (failed) { code = 1; for (const e of errs) console.log('  page error: ' + e); }
  }
  // a place that no dock shows at all is a broken locator
  for (const id of off[0] || []) if (off.every((s) => s.has(id))) { console.log('  ✗ ' + id + ': its place in the scene is outside every dock'); all.add(id); code = 1; }
  if (code) console.log(`\nCOVERAGE GAPS: ${all.size}`);
  else if (quick) console.log(`\nQUICK COVERAGE OK: ${last.entries} entries opened, with every painter and traced scene item claimed. Live event renders were skipped.`);
  else console.log(`\nCOVERAGE OK: every entry found and opened; ${last.total} of ${last.entries} proven to render, ${last.always} always-on layers listed for review by eye; every painter and every traced scene item claimed.`);
  ws.close();
} catch (err) { console.error(err.message || err); code = 2; }
chrome.kill();
process.exit(code);
