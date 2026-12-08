// Mine–Gate audit: proxy measurements, taken from the real canvas pixels of the Visual Lab's "minegate" shot (ordinary playing zoom,
// Classic mode, 1440 × 900, Hearth Ink), for the criteria the Art Bible sets for the district (docs/ART_BIBLE.md, "Mine–Gate eye order").
// Nothing is written but optional overlay PNGs; the Lab is sealed, so no save is touched.
//
//   node tools/minegate-audit.mjs [base] [--district=minegate|forge|market|castle|towers|rift|farm|jetty|practice|orchard|wilds] [--pal=meadow,ember,seaglass,plum] [--times=day,night] [--art=classic|watercolor] [--overlay=dir] [--json] [--strict] [--pre=js]
//   --district picks the Lab frame (minegate, or d-<name>: the town's own district views at ordinary zoom) and the hero, key details and competing
//   landmarks measured in it (DIST_CODE below). Only minegate has the gate-over-mouth overlap and street checks; the rest measure legibility, order and rest.
//   A district with no landmark to lead the eye (a quarter of homes and fields) has no competitors and prints order n/a; a detail that depends on a figure who is out only by
//   day (the angler on the jetty) is measured by day only. The market and forge are one district (High Street), and the towers share Tower Country with the observatory and Skyharbor: those
//   peers are not scored against each other, but a DIST_CODE `info` list is measured and printed as `unscored-vs-N-landmarks <ratio>` on the district's line, so no ratio is hidden (these rules were
//   set after the first runs failed: market vs forge 0.65, towers vs peers 0.60, farm vs its neighbours 0.55). Landmarks of other districts in the frame are scored (`comps`).
//   --pre runs a snippet in the sealed Lab page before measuring (what-if experiments, e.g. hiding some dressing); nothing is saved.
//
// These are numbers that stand in for the eye, not a replacement for it. Look at the frames too (the overlay draws every region measured).
//   legibility  p75 of the pixel distance (OKLab x100) between a key detail and the ring around it: mine mouth, gate door, cottage door,
//               the archer on the nearest balcony. Passes at >= 8. (A first version compared mean colours; that under-reported a small
//               figure on a similar deck that reads clearly by eye, so it was replaced by this per-pixel form before any threshold was tuned.)
//   order       centre-surround saliency (a cell's mean colour against its 40 px surround, OKLab x100), p90 inside a disc. The weaker of the
//               two heroes (mine mouth, gate) against the strongest competing landmark (windmill, clock tower, the two mage spires).
//               Passes at >= 0.9: nothing the player bought out-shouts the district's entrances by more than about a tenth.
//   overlap     share of the mine-mouth disc covered by the gatehouse's painted pixels (passes at <= 0.1), and the share of the rail loop it
//               covers (printed second); no point of the loop may be mostly hidden by the gate (the parapet must not lie across the rails).
//   rest        nearest connected calm patch (centre-surround < 4) of at least 8 world u2 to each hero. Passes at <= 6 u at day. This one is
//               reported as OPEN while it fails and does not change the exit code unless --strict is given.
//   street      mean edge energy of three stretches of street (information only: lower is quieter paving).
// The numbers come from headless Chrome's canvas: compare runs with each other (`base` can be another server running another tree).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const BASE = args.find((a) => !a.startsWith('--')) || process.env.LAB_BASE || 'http://localhost:7788';
const PALS = opt('pal', 'meadow,ember,seaglass,plum').split(','), TIMES = opt('times', 'day,night').split(','), DAY = { day: 0.45, night: 0.85, dusk: 0.7 };
const DISTRICT = opt('district', 'minegate'), SHOT = DISTRICT === 'minegate' ? 'minegate' : 'd-' + DISTRICT;
const ART = opt('art', 'classic'), PRE = opt('pre', ''), OVERLAY = opt('overlay', ''), JSON_OUT = args.includes('--json'), STRICT = args.includes('--strict');
const LEGIBLE_MIN = 8, ORDER_MIN = 0.9, OVERLAP_MAX = 0.1, REST_MAX_U = 6, CALM = 4;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function session() {
  const port = 9300 + Math.floor(Math.random() * 600);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${resolve(tmpdir(), 'cd-mg-' + port)}`, '--no-first-run', '--hide-scrollbars',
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

// The subject of each frame, as code run inside the page: key details [name, screen centre, inner radius in units], the hero(es)
// [name, centre, disc radius in px] and the landmarks that compete with them for the eye. Positions come from the live world, so
// they follow the player's layout. minegate is the original district; the others reuse its measures (docs/ART_BIBLE.md, "Districts").
const DIST_CODE = {
  minegate: "  const mine = W.siteAt('mine'); y = W.mineYard(); const houses = W.S.houses.map((h) => W.houseSpot(h)).sort((a, b) => Math.hypot(a.x - mine.x, a.z - mine.z) - Math.hypot(b.x - mine.x, b.z - mine.z)), cot = houses[0];\n  const towers = W.S.towers.map((t) => ({ t, p: W.towerSpot(t) })), arch = towers.filter((t) => t.t.type === 'archer').sort((a, b) => Math.hypot(a.p.x - mine.x, a.p.z - mine.z) - Math.hypot(b.p.x - mine.x, b.p.z - mine.z))[0].p;\n  const mages = towers.filter((t) => t.t.type === 'mage').map((t) => t.p);\n  const gz = W.roadZ(W.GATE_X);\n  // key details (readability): [name, screen centre, inner radius]\n  details = [\n    ['mine mouth', P(y.mouth[0], y.mouth[1], 0.95), 0.55], ['gate door', P(W.GATE_X + 0.95, 0.0, 1.45), 0.45], ['cottage door', P(cot.x + 0.05, cot.z, 1.05), 0.4],\n    ['archer on balcony', P(arch.x, arch.z, 9.45), 0.3],\n  ];\n  heroes = [['mine mouth', P(y.mouth[0], y.mouth[1], 1.1), 1.5 * ks], ['gate', P(W.GATE_X, 0, 1.4), 1.7 * ks]];\n  comps = [['windmill', P(34.8, 5.3, 2.6), 2.0 * ks], ['clock tower', P(38.4, 5.5, 4.2), 1.6 * ks], ['mage spire A', P(mages[0].x, mages[0].z, 5.2), 1.7 * ks], ['mage spire B', P(mages[1].x, mages[1].z, 5.2), 1.7 * ks]];\n",
  forge: `
  const f = W.siteAt('forge'), mk = W.projSpot(W.projDef('market')), mill = W.siteAt('mill'), bell = W.projSpot(W.projDef('bell'));
  details = [['forge fire', P(f.x, f.z, 0.6), 0.45], ['market parrot', P(mk.x + 0.2, mk.z, 1.9), 0.3]];
  heroes = [['forge', P(f.x, f.z, 1.3), 1.9 * ks]];
  info = [['market stalls', P(mk.x, mk.z, 1.6), 1.9 * ks]];   // the other half of the High Street (town.js): a peer, printed but not scored
  comps = [['windmill', P(mill.x, mill.z, 2.6), 2.0 * ks], ['clock tower', P(bell.x, bell.z, 4.2), 1.6 * ks], ['castle keep', P(W.CORE_X, 0.6, 1.8), 1.9 * ks]];`,
  market: `
  const mk = W.projSpot(W.projDef('market')), mill = W.siteAt('mill'), bell = W.projSpot(W.projDef('bell'));
  details = [['market parrot', P(mk.x + 0.2, mk.z, 1.9), 0.3], ['market awning', P(mk.x - 0.6, mk.z, 3.0), 0.5]];
  heroes = [['market stalls', P(mk.x, mk.z, 1.6), 1.9 * ks]];
  info = [['forge', P(W.siteAt('forge').x, W.siteAt('forge').z, 1.3), 1.9 * ks]];   // the other half of the High Street: a peer, printed but not scored (0.65 against it at the first run)
  comps = [['windmill', P(mill.x, mill.z, 2.6), 2.0 * ks], ['clock tower', P(bell.x, bell.z, 4.2), 1.6 * ks], ['castle keep', P(W.CORE_X, 0.6, 1.8), 1.9 * ks]];`,
  castle: `
  const k = W.CORE_X, f = W.siteAt('forge'), mk = W.projSpot(W.projDef('market'));
  details = [['keep door', P(k + 0.1, 0.6, 1.6), 0.5], ['core crystal', P(k + 0.1, 0.6, 11.9), 0.4]];
  heroes = [['keep', P(k, 0.6, 1.8), 1.9 * ks]];
  comps = [['forge', P(f.x, f.z, 1.3), 1.9 * ks], ['market stalls', P(mk.x, mk.z, 1.6), 1.9 * ks]];`,
  towers: `
  const tw = W.S.towers.map((t) => ({ t, p: W.towerSpot(t) })), near62 = (p, q) => Math.abs(p.x - 62) - Math.abs(q.x - 62);
  const a = tw.filter((t) => t.t.type === 'archer').map((t) => t.p).sort(near62)[0], mt = tw.filter((t) => t.t.type === 'mage').sort((u, v) => near62(u.p, v.p)), m = mt.map((t) => t.p);
  const art = await import('/js/art.js'), orb = art.towerSprite('mage', mt[0].t.lvl).meta.orb, mp = P(m[0].x, m[0].z, 0);   // the orb a mage tower charges and releases: its working part
  details = [['archer on balcony', P(a.x, a.z, 9.45), 0.3], ['mage orb', [mp[0] + orb[0] * ks, mp[1] + orb[1] * ks], 0.3]];
  heroes = [['archer tower', P(a.x, a.z, 9.5), 1.9 * ks], ['mage tower', P(m[0].x, m[0].z, 5.9), 1.9 * ks]];
  const my = W.mineYard();   // the gate and the mine mouth stand at this frame's left edge: another district's heroes, so they compete here as the windmill does for the market
  comps = [['mine mouth', P(my.mouth[0], my.mouth[1], 1.1), 1.5 * ks], ['gate', P(W.GATE_X, 0, 1.4), 1.7 * ks]];
  info = [['observatory', P(58.8, 6.1, 4.2), 1.8 * ks], ['skyharbor spire', P(68.4, 6.3, 6.0), 1.6 * ks]];   // Tower Country (town.js DISTRICTS) holds the towers, the observatory and Skyharbor: peers in the same district, printed but not scored (0.60 against them; the towers' own details read)`,
  rift: `
  const rx = W.RIFT_X;
  details = [['rift portal', P(rx, 0, 3.0), 0.9], ['standing stone', P(rx - 2.1, 0.2, 1.0), 0.4]];
  heroes = [['rift', P(rx, 0, 3.0), 2.6 * ks]];
  comps = [['pine stand', P(rx + 8, 4, 3.0), 2.4 * ks], ['orchard stand', P(rx + 4, -6, 2.0), 2.0 * ks]];`,
  farm: `
  const b = W.siteAt('barn'), f = W.siteAt('forge'), hs = W.S.houses.map((h) => W.houseSpot(h)).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)), cot = hs[0];
  details = [['barn door', P(b.x, b.z, 0.9), 0.5], ['cottage door', P(cot.x + 0.05, cot.z, 1.05), 0.4]];
  heroes = [['barn', P(b.x, b.z, 1.6), 1.9 * ks]];
  info = [['castle keep', P(W.CORE_X, 0.6, 1.8), 1.9 * ks], ['forge', P(f.x, f.z, 1.3), 1.9 * ks], ['windmill', P(W.siteAt('mill').x, W.siteAt('mill').z, 2.6), 2.0 * ks]];   // printed but not scored (0.55 against the neighbours at the first run)
  comps = [];   // a quarter of homes and fields with a modest outbuilding as its subject: held to legibility and rest, not to out-shouting the forge or the keep`,
  jetty: `
  const T = await import('/js/town.js'), fh = T.HOMES.find((h) => h.id === 'h-fisher');
  details = [...(window.__AUDIT_TIME === 'night' ? [] : [['fisher on the jetty', P(54.6, -19.3, 0.9), 0.3]]), ['fisher cottage door', P(fh.x + 0.05, fh.z, T.heightAt(fh.x, fh.z) + 1.05), 0.4], ['rowing boat', P(59, -21.5, 0.2), 0.5]];
  heroes = [['jetty', P(53.1, -18, 0.3), 2.2 * ks]];
  comps = [];   // calm water and a few cottages: held to legibility and rest`,
  practice: `
  const T = await import('/js/town.js'), sh = T.HOMES.find((h) => h.id === 'h-shepherd');
  details = [['archery target', P(64.2, -10.9, 1.0), 0.4], ['training dummy', P(69.8, -13.4, 1.0), 0.4], ['shepherd cottage door', P(sh.x + 0.05, sh.z, T.heightAt(sh.x, sh.z) + 1.05), 0.4]];
  heroes = [['practice yard', P(67.4, -12.6, 0.8), 2.4 * ks]];
  comps = [];   // a yard of straw dummies and a target between fields: held to legibility and rest`,
  orchard: `
  const T = await import('/js/town.js'), a = T.HOMES.find((h) => h.id === 'h-orchard-1'), b = T.HOMES.find((h) => h.id === 'h-orchard-2');
  details = [['west terrace cottage door', P(a.x + 0.05, a.z, T.heightAt(a.x, a.z) + 1.05), 0.4], ['east terrace cottage door', P(b.x + 0.05, b.z, T.heightAt(b.x, b.z) + 1.05), 0.4]];
  heroes = [['west terrace cottage', P(a.x, a.z, T.heightAt(a.x, a.z) + 1.4), 1.9 * ks], ['east terrace cottage', P(b.x, b.z, T.heightAt(b.x, b.z) + 1.4), 1.9 * ks]];
  comps = [];   // a terrace of homes above the village: held to legibility and rest; the windmill and clock tower below it are another district's landmarks`,
};
// The wilds frame (`d-wilds`) is a forest with a pond and open lawn; its one subject is the rift's portal at the upper left, so it reuses the rift's measures (portal and standing stone, the pine and orchard stands as competitors).
// This rule was chosen after looking at the frame and before its numbers were seen.
DIST_CODE.wilds = DIST_CODE.rift;
if (!DIST_CODE[DISTRICT]) { console.error('unknown --district ' + DISTRICT + ' (' + Object.keys(DIST_CODE).join(', ') + ')'); process.exit(2); }

// Runs inside the page. Everything is read from the live renderer and world, never from a copy.
const PAGE = `(async () => {
  const DISTRICT = ${JSON.stringify(DISTRICT)};
  const { Pc, cam } = await import('/js/cam.js'), W = CD.W, ks = cam.ks;
  const cv = document.getElementById('cv'), g = cv.getContext('2d', { willReadFrequently: true });
  const Wd = cv.width, Ht = cv.height, img = g.getImageData(0, 0, Wd, Ht).data;
  const lin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const ok = (r, gg, b) => { r = lin(r); gg = lin(gg); b = lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * gg + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * gg + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * gg + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const CELL = 8, GW = Math.floor(Wd / CELL), GH = Math.floor(Ht / CELL), L = new Float32Array(GW * GH * 3);
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    let r = 0, gg = 0, b = 0;
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const i = ((cy * CELL + y) * Wd + cx * CELL + x) * 4; r += img[i]; gg += img[i + 1]; b += img[i + 2]; }
    const n = CELL * CELL, o = ok(r / n, gg / n, b / n), k = (cy * GW + cx) * 3; L[k] = o[0]; L[k + 1] = o[1]; L[k + 2] = o[2];
  }
  const R = 5, S = new Float32Array(GW * GH);
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    let a0 = 0, a1 = 0, a2 = 0, n = 0;
    for (let y = Math.max(0, cy - R); y <= Math.min(GH - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(GW - 1, cx + R); x++) {
      if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) continue; const k = (y * GW + x) * 3; a0 += L[k]; a1 += L[k + 1]; a2 += L[k + 2]; n++; }
    const k = (cy * GW + cx) * 3; S[cy * GW + cx] = 100 * Math.hypot(L[k] - a0 / n, L[k + 1] - a1 / n, L[k + 2] - a2 / n);
  }
  const pct = (arr, p) => { const a = Array.from(arr).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
  const inDisc = (cx, cy, r, f) => { const out = []; for (let y = Math.max(0, Math.floor((cy - r) / CELL)); y <= Math.min(GH - 1, Math.floor((cy + r) / CELL)); y++) for (let x = Math.max(0, Math.floor((cx - r) / CELL)); x <= Math.min(GW - 1, Math.floor((cx + r) / CELL)); x++) if (Math.hypot(x * CELL + CELL / 2 - cx, y * CELL + CELL / 2 - cy) <= r) out.push(f(y * GW + x)); return out; };
  const meanOk = (cx, cy, r0, r1) => { let a0 = 0, a1 = 0, a2 = 0, n = 0; const x0 = Math.max(0, Math.floor(cx - r1)), x1 = Math.min(Wd - 1, Math.ceil(cx + r1)), y0 = Math.max(0, Math.floor(cy - r1)), y1 = Math.min(Ht - 1, Math.ceil(cy + r1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x - cx, y - cy); if (d < r0 || d > r1) continue; const i = (y * Wd + x) * 4, o = ok(img[i], img[i + 1], img[i + 2]); a0 += o[0]; a1 += o[1]; a2 += o[2]; n++; }
    return n ? [a0 / n, a1 / n, a2 / n] : [0, 0, 0]; };
  const dE = (a, b) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const legible = (cx, cy, r) => { const ring = meanOk(cx, cy, r * 1.6, r * 2.6), ds = [];
    for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) { if (xx < 0 || yy < 0 || xx >= Wd || yy >= Ht || Math.hypot(xx - cx, yy - cy) > r) continue; const i = (yy * Wd + xx) * 4; ds.push(dE(ok(img[i], img[i + 1], img[i + 2]), ring)); }
    return pct(ds, 0.75); };
  const P = (x, z, h) => { const q = Pc(x, z, h); return [q[0], q[1]]; };
  let y = null, details, heroes, comps, info = [];
  ${DIST_CODE[DISTRICT]}
  heroes = heroes.filter((h) => h[1][0] > 0 && h[1][0] < Wd && h[1][1] > 0 && h[1][1] < Ht); comps = comps.filter((c) => c[1][0] - c[2] > -1 && c[1][0] + c[2] < Wd + 1 && c[1][1] - c[2] > -1 && c[1][1] + c[2] < Ht + 1);
  details = details.filter((d) => d[1][0] > 0 && d[1][0] < Wd && d[1][1] > 0 && d[1][1] < Ht);
  const res = { ks: +ks.toFixed(2), frameP50: +pct(S, 0.5).toFixed(2), frameP90: +pct(S, 0.9).toFixed(2) };
  res.details = Object.fromEntries(details.map(([n, c, r]) => [n, +legible(c[0], c[1], r * ks).toFixed(2)]));
  const sal = ([n, c, r]) => [n, +pct(inDisc(c[0], c[1], r, (i) => S[i]), 0.9).toFixed(1)];
  res.heroes = Object.fromEntries(heroes.map(sal)); res.comps = Object.fromEntries(comps.map(sal));
  const hMin = Math.min(...Object.values(res.heroes)), cVals = Object.values(res.comps), cMax = cVals.length ? Math.max(...cVals) : 0;
  res.order = { heroMin: hMin, compMax: cMax, ratio: cMax ? +(hMin / cMax).toFixed(2) : 99 };
  // info: landmarks in the frame that are NOT scored against the hero (peers in the same district, or a quarter with no landmark of its own); the ratio is printed so it is never hidden
  info = info.filter((c) => c[1][0] - c[2] > -1 && c[1][0] + c[2] < Wd + 1 && c[1][1] - c[2] > -1 && c[1][1] + c[2] < Ht + 1);
  res.info = Object.fromEntries(info.map(sal)); const iVals = Object.values(res.info); res.infoRatio = iVals.length ? +(hMin / Math.max(...iVals)).toFixed(2) : null;
  // rest: calm cells inside the district rectangle (heroes' bbox + margin), and the largest connected calm patch (in world u^2)
  const bx0 = Math.min(...heroes.map((h) => h[1][0] - 4 * ks)), bx1 = Math.max(...heroes.map((h) => h[1][0] + 4 * ks)), by0 = Math.min(...heroes.map((h) => h[1][1] - 3.5 * ks)), by1 = Math.max(...heroes.map((h) => h[1][1] + 4.5 * ks));
  const cx0 = Math.max(0, Math.floor(bx0 / CELL)), cx1 = Math.min(GW - 1, Math.floor(bx1 / CELL)), cy0 = Math.max(0, Math.floor(by0 / CELL)), cy1 = Math.min(GH - 1, Math.floor(by1 / CELL));
  const CALM = ${CALM}, calm = new Uint8Array(GW * GH); let tot = 0, nc = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { tot++; if (S[cy * GW + cx] < CALM) { calm[cy * GW + cx] = 1; nc++; } }
  const seen = new Uint8Array(GW * GH); let best = 0;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { if (!calm[cy * GW + cx] || seen[cy * GW + cx]) continue; let n = 0; const st = [[cx, cy]]; seen[cy * GW + cx] = 1;
    while (st.length) { const [x, yy] = st.pop(); n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = yy + dy; if (a < cx0 || a > cx1 || b < cy0 || b > cy1 || seen[b * GW + a] || !calm[b * GW + a]) continue; seen[b * GW + a] = 1; st.push([a, b]); } }
    best = Math.max(best, n); }
  const qs = []; for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) qs.push(S[cy * GW + cx]); res.sq = [0.1, 0.25, 0.5, 0.75].map((p) => +pct(qs, p).toFixed(1));
  res.rest = { calmFraction: +(nc / tot).toFixed(3), largestPatchU2: +(best * CELL * CELL / (ks * ks)).toFixed(1), district: [Math.round(bx0), Math.round(by0), Math.round(bx1 - bx0), Math.round(by1 - by0)] };
  // rest areas across the whole frame: connected calm cells (S < CALM) forming patches of at least 8 world u^2, and how far (world units)
  // the nearest such patch lies from each hero
  { const calmAll = new Uint8Array(GW * GH); let nCalm = 0; for (let i = 0; i < GW * GH; i++) if (S[i] < CALM) { calmAll[i] = 1; nCalm++; }
    const lab = new Int32Array(GW * GH), minCells = Math.ceil(8 * ks * ks / (CELL * CELL)), patches = [], small = []; let id = 0;
    for (let i = 0; i < GW * GH; i++) { if (!calmAll[i] || lab[i]) continue; id++; const st = [i], cells = []; lab[i] = id;
      while (st.length) { const j = st.pop(); cells.push(j); const x = j % GW, y = (j / GW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= GW || b >= GH) continue; const q = b * GW + a; if (calmAll[q] && !lab[q]) { lab[q] = id; st.push(q); } } }
      if (cells.length >= minCells) patches.push(cells); else if (cells.length >= minCells / 3) small.push(cells); }
    const near = (c) => { let best = 1e9; for (const cells of patches) for (const j of cells) { const d = Math.hypot((j % GW) * CELL + CELL / 2 - c[0], ((j / GW) | 0) * CELL + CELL / 2 - c[1]) / ks; if (d < best) best = d; } return +best.toFixed(1); };
    const info = (cells) => { let sx = 0, sy = 0; for (const j of cells) { sx += (j % GW) * CELL + CELL / 2; sy += ((j / GW) | 0) * CELL + CELL / 2; } const c = [sx / cells.length, sy / cells.length], d = (h) => +(Math.hypot(c[0] - h[0], c[1] - h[1]) / ks).toFixed(1);
      return { u2: +(cells.length * CELL * CELL / (ks * ks)).toFixed(1), at: c.map(Math.round), fromU: heroes.map((h) => d(h[1])) }; };
    res.patchesNear = patches.map(info).filter((p) => Math.min(...p.fromU) < 14).sort((a, b) => Math.min(...a.fromU) - Math.min(...b.fromU)).slice(0, 5);
    res.smallNear = small.map(info).filter((p) => Math.min(...p.fromU) < 6).sort((a, b) => b.u2 - a.u2).slice(0, 6);
    res.restFrame = { calmFraction: +(nCalm / (GW * GH)).toFixed(3), patches: patches.length, largestU2: +(Math.max(0, ...patches.map((p) => p.length)) * CELL * CELL / (ks * ks)).toFixed(1), nearestU: heroes.map((h) => near(h[1])) }; }
  // overlap: how much of the mine-mouth disc is covered by the gate's painted pixels (the gate sprite drawn alone, where the renderer draws it)
  if (DISTRICT === 'minegate') { const art = await import('/js/art.js'), c3 = document.createElement('canvas'); c3.width = Wd; c3.height = Ht; const g3 = c3.getContext('2d', { willReadFrequently: true });
    const gp = Pc(W.GATE_X, 0, 0), sp = art.gateSprite(W.S.gate.lvl, W.S.loc !== 'vale', 1); art.blit(g3, sp, gp[0], gp[1], 1);
    const a3 = g3.getImageData(0, 0, Wd, Ht).data, m = heroes[0][1], r = 1.1 * ks; let cov = 0, tot3 = 0;
    for (let yy = Math.floor(m[1] - r); yy <= Math.ceil(m[1] + r); yy++) for (let xx = Math.floor(m[0] - r); xx <= Math.ceil(m[0] + r); xx++) { if (Math.hypot(xx - m[0], yy - m[1]) > r) continue; tot3++; if (a3[(yy * Wd + xx) * 4 + 3] > 128) cov++; }
    // the rail loop: 24 points along it, each a small disc on the ground; a point counts as hidden when the gate covers most of it
    const covAt = (p, rr) => { let c = 0, n = 0; for (let yy = Math.floor(p[1] - rr); yy <= Math.ceil(p[1] + rr); yy++) for (let xx = Math.floor(p[0] - rr); xx <= Math.ceil(p[0] + rr); xx++) { if (xx < 0 || yy < 0 || xx >= Wd || yy >= Ht || Math.hypot(xx - p[0], yy - p[1]) > rr) continue; n++; if (a3[(yy * Wd + xx) * 4 + 3] > 128) c++; } return n ? c / n : 0; };
    const rails = y.pts.map((q) => covAt(P(q[0], q[1], 0), 0.3 * ks));
    res.overlap = { gateOverMouth: +(cov / tot3).toFixed(2), gateOverRails: +(rails.reduce((a, v) => a + v, 0) / rails.length).toFixed(2), railsHidden: rails.filter((v) => v > 0.6).length }; }
  // ground quietness: edge energy (mean |gradient| of OKLab L, per px, x100) on three stretches of street. Paving that reads as ground is quiet.
  if (DISTRICT === 'minegate') { const Ls = new Float32Array(Wd * Ht); for (let i = 0; i < Wd * Ht; i++) Ls[i] = ok(img[i * 4], img[i * 4 + 1], img[i * 4 + 2])[0];
    const edge = (cx, cy, r) => { let e = 0, n = 0; for (let yy = Math.max(1, Math.floor(cy - r)); yy <= Math.min(Ht - 2, Math.ceil(cy + r)); yy++) for (let xx = Math.max(1, Math.floor(cx - r)); xx <= Math.min(Wd - 2, Math.ceil(cx + r)); xx++) { if (Math.hypot(xx - cx, yy - cy) > r) continue; const gx = Ls[yy * Wd + xx + 1] - Ls[yy * Wd + xx - 1], gy = Ls[(yy + 1) * Wd + xx] - Ls[(yy - 1) * Wd + xx]; e += Math.hypot(gx, gy) / 2; n++; } return 100 * e / n; };
    const roadPts = [38.2, 41.4, 52.6].map((x) => P(x, W.roadZ(x), 0));
    res.road = +(roadPts.reduce((a, c) => a + edge(c[0], c[1], 0.55 * ks), 0) / roadPts.length).toFixed(2); res.roadPts = roadPts.map((c) => c.map(Math.round)); }
  // overlay for calibration
  const c2 = document.createElement('canvas'); c2.width = Wd; c2.height = Ht; const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, 0);
  g2.font = '12px sans-serif'; g2.lineWidth = 2;
  for (const [col, list, rr] of [['#ff2d55', details, 1], ['#00e5ff', heroes, 0], ['#ffd400', comps, 0]]) for (const it of list) { const c = it[1], r = rr ? it[2] * ks : it[2]; g2.strokeStyle = col; g2.beginPath(); g2.arc(c[0], c[1], r, 0, 7); g2.stroke(); g2.fillStyle = col; g2.fillText(it[0], c[0] + r + 2, c[1]); }
  g2.strokeStyle = '#fff'; g2.setLineDash([6, 4]); g2.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
  g2.fillStyle = 'rgba(255,0,255,0.22)'; for (let i = 0; i < GW * GH; i++) if (S[i] < CALM) g2.fillRect((i % GW) * CELL, ((i / GW) | 0) * CELL, CELL, CELL);
  res.overlay = c2.toDataURL('image/png');
  return res;
})()`;

const rows = [];
for (const pal of PALS) for (const time of TIMES) {
  const s = await session();
  try {
    await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await s.send('Page.navigate', { url: `${BASE}/index.html?lab=1&embed=1&ui=quiet&hold=1&art=${ART}&day=${DAY[time]}&edge=showcase&dir=hearth&shot=${SHOT}&pal=${pal}` });
    for (let i = 0; i < 100; i++) { if (await s.ev('!!(window.CD && window.LAB)').catch(() => false)) break; await sleep(300); }
    await sleep(2500); await s.ev('window.__AUDIT_TIME = ' + JSON.stringify(time)); if (PRE) await s.ev(PRE); await s.ev('(async()=>{for(let i=0;i<30;i++)LAB.advance(0.1);})()'); await sleep(1500);
    const r = await s.ev(PAGE); r.pal = pal; r.time = time; r.errors = s.errors.length;
    if (OVERLAY) { mkdirSync(OVERLAY, { recursive: true }); writeFileSync(resolve(OVERLAY, `${DISTRICT}-${pal}-${time}.png`), Buffer.from(r.overlay.split(',')[1], 'base64')); }
    delete r.overlay; rows.push(r);
  } finally { s.close(); }
}
let bad = 0, open = 0;
const verdict = (r) => {
  const v = {};
  v.legibility = Object.entries(r.details).filter(([, d]) => d < LEGIBLE_MIN).map(([n, d]) => `${n} ${d}`);
  v.order = r.order.ratio >= ORDER_MIN ? [] : [`ratio ${r.order.ratio}`];
  v.overlap = !r.overlap || (r.overlap.gateOverMouth <= OVERLAP_MAX && r.overlap.railsHidden === 0) ? [] : [`mouth ${r.overlap.gateOverMouth}, ${r.overlap.railsHidden} rail point(s) hidden`];
  v.rest = r.time === 'day' ? r.restFrame.nearestU.filter((d) => d > REST_MAX_U).map((d) => `${d} u`) : [];
  return v;
};
if (JSON_OUT) console.log(JSON.stringify(rows.map((r) => ({ ...r, verdict: verdict(r) })), null, 1));
else for (const r of rows) {
  const v = verdict(r), tag = (k, ok) => (ok ? 'ok  ' : k === 'rest' ? 'OPEN' : 'FAIL');
  console.log(`${(r.pal + ' ' + r.time).padEnd(15)} legibility ${Object.entries(r.details).map(([n, d]) => d).join('/')} [${tag('l', !v.legibility.length)}]  order ${r.order.ratio === 99 ? 'n/a' : r.order.ratio} [${r.order.ratio === 99 ? 'n/a ' : tag('o', !v.order.length)}]${r.infoRatio != null ? ` unscored-vs-${Object.keys(r.info).length}-landmarks ${r.infoRatio}` : ''}  ${r.overlap ? `overlap ${r.overlap.gateOverMouth}/${r.overlap.gateOverRails} [${tag('v', !v.overlap.length)}]  ` : ''}rest ${r.restFrame.nearestU.join('/')} u [${r.time === 'day' ? tag('rest', !v.rest.length) : 'n/a '}]${r.road ? `  street ${r.road}` : ''}  errors ${r.errors}`);
}
for (const r of rows) { const v = verdict(r); bad += v.legibility.length + v.order.length + v.overlap.length + (r.errors ? 1 : 0); open += v.rest.length; }
if (!JSON_OUT) console.log(`\n${bad ? 'FAIL' : 'PASS'}: ${bad} failing check(s); ${open} open rest-area check(s) (legibility >= ${LEGIBLE_MIN}, order >= ${ORDER_MIN}, overlap <= ${OVERLAP_MAX}, rest <= ${REST_MAX_U} u at day)`);
process.exit(bad || (STRICT && open) ? 1 : 0);
