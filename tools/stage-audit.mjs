// Stage audit: measures the Visual Lab's stage scene (a cottage, the mine with a moving cart, an archer tower and the gate, drawn by
// the real renderer from the real painters) and the frame cost of drawing it. Nothing is written; the Lab is sealed.
//
//   node tools/stage-audit.mjs [base] [--dirs=town,lantern,hearth] [--secs=6] [--w=1440 --h=900] [--json]
//
// Checks per art version (see docs/VISUAL_LAB.md, "Stage audit"):
//   anchor     the click box of a sprite is centred on its world point, and its foot sits where the sprite's foot margin says
//   contact    the ground right under a building's base is darker than the same ground two units out (a contact shadow exists)
//   light      the left half of a lit shaft/face is lighter than its right half (one warm light from the upper left)
//   pivot      the cart's wheels sit on the two rails (offset curves of the loop) and its heading follows the rail
//   occlusion  focusing the mine fades what stands in front of it, and nothing else
//   frame      CD.UI.perf.ms over the run, with the cart moving and the camera drifting, plus a CPU profile split by what spent the time
// The numbers are from headless Chrome's software canvas: compare versions with each other, not with a GPU.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const BASE = args.find((a) => !a.startsWith('--')) || process.env.LAB_BASE || 'http://localhost:7788';
const DIRS = opt('dirs', 'town,lantern,hearth').split(',');
const SECS = +opt('secs', 6), W = +opt('w', 1440), H = +opt('h', 900), JSON_OUT = args.includes('--json');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function session() {
  const port = 9300 + Math.floor(Math.random() * 600);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${resolve(tmpdir(), 'cd-stage-' + port)}`, '--no-first-run', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  let t = null;
  for (let i = 0; i < 60 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); } catch {} if (!t) await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0; const wait = new Map(), errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: false });   // never accept the "import an older kingdom" prompt
  });
  const send = (method, params = {}) => new Promise((r, j) => { const id = ++seq; wait.set(id, (m) => (m.error ? j(new Error(method + ': ' + m.error.message)) : r(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { send, ev, errors, close: () => { try { ws.close(); } catch {} chrome.kill(); } };
}

// Runs inside the page. Everything is read from the live renderer and world, never from a copy.
const AUDIT = `(async () => {
  const camMod = await import('/js/cam.js'), art = await import('/js/art.js'), { Pc } = camMod, cam = camMod.cam, Wd = CD.W;
  const cv = document.getElementById('cv'), g = cv.getContext('2d', { willReadFrequently: true }), dpr = cam.dpr || 1;
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));
  await frame();
  const lum = (x, y, rx = 3, ry = 2) => { const d = g.getImageData(Math.round((x - rx) * dpr), Math.round((y - ry) * dpr), Math.max(1, Math.round(2 * rx * dpr)), Math.max(1, Math.round(2 * ry * dpr))).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; } return s / n; };
  const r2 = (v) => Math.round(v * 100) / 100, out = { ks: r2(cam.ks) };
  const ks = cam.ks, mine = Wd.siteAt('mine'), nearHouse = Wd.S.houses.map((h) => ({ h, p: Wd.houseSpot(h) })).sort((a, b) => Math.hypot(a.p.x - mine.x, a.p.z - mine.z) - Math.hypot(b.p.x - mine.x, b.p.z - mine.z))[0];
  const tower = Wd.S.towers.map((tw) => ({ tw, p: Wd.towerSpot(tw) })).filter((t) => t.tw.type === 'archer').sort((a, b) => Math.hypot(a.p.x - mine.x, a.p.z - mine.z) - Math.hypot(b.p.x - mine.x, b.p.z - mine.z))[0];
  const subjects = { cottage: nearHouse.p, mine, tower: tower.p, gate: { x: Wd.GATE_X, z: 0 } };
  // anchor: the renderer's own click boxes
  out.anchor = {};
  for (const [id, key] of [['mine', 'mine'], ['gate', 'gate'], ['cottage', 'cottage']]) {
    const b = LAB.assets.screenBox(id); if (!b) { out.anchor[key] = null; continue; }
    const cands = key === 'cottage' ? Wd.S.houses.map((h) => Wd.houseSpot(h)) : [subjects[key]];
    const best = cands.map((p) => { const q = Pc(p.x, p.z, 0); return { dx: Math.abs((b[0] + b[2]) / 2 - q[0]), foot: b[3] - q[1] }; }).sort((a, c) => a.dx - c.dx)[0];
    out.anchor[key] = { centreErrPx: r2(best.dx), footBelowOriginPx: r2(best.foot), footBelowOriginUnits: r2(best.foot / ks) };
  }
  // contact: the painted sprite itself. Just under the base (a strip from half a unit above the anchor to half a unit below) there must be
  // dark, translucent paint, the soft contact shadow baked into the sprite, wider than the building's own footprint line
  out.contact = {};
  const sprites = { cottage: art.houseSprite({ style: nearHouse.h.style || 'cottage', seed: nearHouse.h.seed || 0, lvl: nearHouse.h.lvl || 1, wall: nearHouse.h.wall, roof: nearHouse.h.roof }),
    mine: art.mineSprite(), tower: art.towerSprite('archer', tower.tw.lvl), gate: art.gateSprite(Wd.S.gate.lvl, false, 1) };
  for (const [k, sp] of Object.entries(sprites)) {
    const c = sp.c, gx = c.getContext('2d', { willReadFrequently: true }), u = sp.bakeKs * dpr, y0 = Math.round(sp.ay / cam.ks * u - 0.5 * u), y1 = Math.round(sp.ay / cam.ks * u + 0.5 * u);
    const d = gx.getImageData(0, Math.max(0, y0), c.width, Math.max(1, Math.min(c.height, y1) - Math.max(0, y0))).data; let soft = 0, any = 0, n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; if (a > 0.02) any++; if (a > 0.03 && a < 0.92 && l < 140) soft++; }
    out.contact[k] = { softShadowFraction: r2(soft / n), painted: r2(any / n) };
  }
  // light: left half versus right half of the tower's shaft, 1.6 world units up (the shaft is a round or squared volume lit from the upper left)
  const tq = Pc(tower.p.x, tower.p.z, 1.6), hw = ks * 0.34;
  out.light = { tower: { left: r2(lum(tq[0] - hw, tq[1], 3, 5)), right: r2(lum(tq[0] + hw, tq[1], 3, 5)) } };
  out.light.tower.leftLighter = out.light.tower.left > out.light.tower.right;
  const mq = Pc(mine.x, mine.z, 2.2);
  out.light.hill = { left: r2(lum(mq[0] - ks * 1.6, mq[1] - ks * 1.0, 4, 4)), right: r2(lum(mq[0] + ks * 1.5, mq[1] - ks * 0.9, 4, 4)) };
  out.light.hill.leftLighter = out.light.hill.left > out.light.hill.right;
  // pivot: the cart's wheels and rail line, from the same loop the ground pass draws
  const y = Wd.mineYard(), cart = Wd.live.carts[0];
  if (cart) {
    const a = y.atS(cart.s || 0), b = y.atS((cart.s || 0) + 0.05), th = Math.atan2(b[1] - a[1], b[0] - a[0]), hd = Math.atan2(a[3], a[2]);
    let dh = Math.abs(th - hd) % (2 * Math.PI); if (dh > Math.PI) dh = 2 * Math.PI - dh;
    out.pivot = { cartOnLoop: true, headingVsRailDeg: r2(dh * 180 / Math.PI), s: r2(cart.s || 0), carts: Wd.live.carts.length };
    const mineArt = await import('/js/perspective-mine.js').catch(() => ({})), { LANTERN } = await import('/js/artdir.js');
    const G = mineArt.MINE_GAUGE || 0.52, N = 72, rail = [[], []];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = y.at(u), a = y.at(u - 1 / N), b = y.at(u + 1 / N);
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
      for (const [j, side] of [[0, 1], [1, -1]]) rail[j].push([p[0] - side * tz / tl * G / 2, p[1] + side * tx / tl * G / 2]);
    }
    const segDist = (p, A, B) => { const dx = B[0] - A[0], dz = B[1] - A[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dz) / l2)); return Math.hypot(p[0] - (A[0] + t * dx), p[1] - (A[1] + t * dz)); };
    // Sample the exact painted axles. Older builds used a straight wheelbase along the centre tangent.
    const L = y.perim || 8, off = { straight: 0, bend: 0 };
    for (let k = 0; k < 48; k++) {
      const s = k / 48 * L, q = y.atS(s), q2 = y.atS(s + 0.1), ql = Math.hypot(q[2], q[3]) || 1, ux = q[2] / ql, uz = q[3] / ql;
      let turn = Math.abs(Math.atan2(q2[3], q2[2]) - Math.atan2(q[3], q[2]));
      turn = Math.min(turn, 2 * Math.PI - turn);
      const axles = LANTERN && mineArt.oreCartAxles ? mineArt.oreCartAxles(y, s)
        : [-0.34, 0.34].map(a => ({ x: q[0] + ux * a, z: q[1] + uz * a, ux, uz }));
      for (const axle of axles) for (const [j, side] of [[0, 1], [1, -1]]) {
        const wheel = [axle.x - side * axle.uz * G / 2, axle.z + side * axle.ux * G / 2];
        let m = 1e9; for (let i = 0; i < N; i++) m = Math.min(m, segDist(wheel, rail[j][i], rail[j][i + 1]));
        const key = turn < 0.04 ? 'straight' : 'bend'; off[key] = Math.max(off[key], m);
      }
    }
    out.pivot.gauge = G; out.pivot.loopLength = r2(L); out.pivot.wheelOffRailStraightUnits = r2(off.straight); out.pivot.wheelOffRailBendUnits = r2(off.bend);
  } else out.pivot = { cartOnLoop: false };
  // occlusion: focus the mine as a player does; the gate or a cottage in front should be a cover, the mine the subject
  LAB.shot('mine'); for (let i = 0; i < 6; i++) { LAB.advance(1); await frame(); }
  const oc = LAB.occlusion();
  out.occlusion = { targets: (oc.targets || []).length, covers: (oc.covers || []).map((c) => c.key || c.id || c), automatic: oc.automatic };
  LAB.shot('stage'); LAB.advance(1); await frame();
  return out;
})()`;

// frame cost: drift the camera and let the cart run; read the game's own frame-time meter
const MEASURE = `(async (secs) => {
  const ms = [], t0 = performance.now(); let i = 0;
  await new Promise((res) => { const tick = () => { if (performance.now() - t0 > secs * 1000) return res(); CD.pan(Math.sin(i / 40) * 40, Math.cos(i / 55) * 24); i++; if (i % 3 === 0) ms.push(CD.UI.perf.ms); requestAnimationFrame(tick); }; tick(); });
  ms.sort((a, b) => a - b); const avg = ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length);
  return { samples: ms.length, avgMs: +avg.toFixed(2), p95Ms: +ms[Math.floor(ms.length * 0.95)].toFixed(2), worstMs: +ms.at(-1).toFixed(1) };
})`;

// what spent the time: a CPU profile bucketed by what the function is
function bucket(name, url) {
  const f = (url.split('/').pop() || '').replace(/[?].*/, '');
  if (!f) return /garbage/i.test(name) ? 'garbage collector' : /idle/i.test(name) ? 'idle' : '(browser: canvas raster, compositing)';
  if (/^(art|perspective-.*|contours|kit).js$/.test(f)) return 'sprite painters and blits (art.js, perspective-*.js)';
  if (/^(render|vitals|focus-occlusion|celebrations|guests).js$/.test(f)) return 'scene drawing (render.js, vitals.js, …)';
  if (/^(town.*|cam|perspective).js$/.test(f)) return 'ground and camera (town-*.js, cam.js)';
  if (/^(world|main|layout).js$/.test(f)) return 'simulation and frame loop (world.js, main.js)';
  return 'other game modules';
}

const results = [];
for (const dir of DIRS) {
  const s = await session();
  try {
    await s.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await s.send('Page.navigate', { url: `${BASE}/index.html?lab=1&embed=1&ui=quiet&hold=1&art=classic&day=0.45&edge=showcase&dir=${dir}&shot=stage` });
    for (let i = 0; i < 120; i++) { if (await s.ev('!!(window.CD && window.LAB)').catch(() => false)) break; await sleep(300); }
    await sleep(2500); await s.ev('LAB.advance(3)'); await sleep(1500);
    const audit = await s.ev(AUDIT);
    await s.ev('LAB.hold(false)').catch(() => {}); await sleep(1500);
    await s.send('Profiler.enable'); await s.send('Profiler.setSamplingInterval', { interval: 500 }); await s.send('Profiler.start');
    const frame = await s.ev(`(${MEASURE})(${SECS})`);
    const { profile } = await s.send('Profiler.stop');
    const self = new Map(); const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => { const n = byId.get(id); const dt = (profile.timeDeltas[i] || 0) / 1000; const b = bucket(n.callFrame.functionName || '(anon)', n.callFrame.url || ''); self.set(b, (self.get(b) || 0) + dt); });
    const total = [...self.values()].reduce((a, b) => a + b, 0) || 1;
    const split = Object.fromEntries([...self.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(100 * v / total).toFixed(1) + '%']));
    results.push({ dir, audit, frame, cpuSplit: split, errors: s.errors.slice(0, 3) });
  } catch (e) { results.push({ dir, error: String(e).slice(0, 200) }); }
  s.close();
}
if (JSON_OUT) console.log(JSON.stringify(results, null, 1));
else for (const r of results) {
  console.log(`\n== ${r.dir} ==`);
  if (r.error) { console.log('  FAILED', r.error); continue; }
  const a = r.audit;
  console.log('  anchor   ', JSON.stringify(a.anchor));
  console.log('  contact  ', JSON.stringify(Object.fromEntries(Object.entries(a.contact).map(([k, v]) => [k, v.softShadowFraction]))), '(share of the strip under each base painted as soft dark shadow)');
  console.log('  light    ', JSON.stringify(Object.fromEntries(Object.entries(a.light).map(([k, v]) => [k, v.leftLighter]))), '(left half lighter than right half)');
  console.log('  pivot    ', JSON.stringify(a.pivot));
  console.log('  occlusion', JSON.stringify(a.occlusion));
  console.log('  frame    ', JSON.stringify(r.frame));
  console.log('  cpu split', JSON.stringify(r.cpuSplit));
  if (r.errors.length) console.log('  page errors', r.errors);
}
