// Visual Lab · model workspace. Opens a rigged model (js/models/*.js, drawn by js/rig.js) in an interactive viewport
// next to the previous flat painting of the same asset, at the same scale and animation time; a strip at true game
// size; and the live kingdom frames below, where the same model is running. Every edit is applied to the model object
// inside every game frame, so the viewport, the game-size strip and the scenes all change on the next frame.
// Save writes the model file back (dev server started with CD_LAB_WRITE=1); Copy JSON works everywhere.
const $ = (id) => document.getElementById(id);
// lab.html defines LABHOST after its imports run, so look it up when used
const HOST = new Proxy({}, { get: (_, k) => window.LABHOST[k] });
const st = { id: null, t: 0, play: true, speed: 1, clip: null, sel: null, yaw: null, pitch: null, zoom: 1, panX: 0, panY: 0,
  compare: true, pivots: true, sil: false, mag: 2, snapshot: null, last: performance.now(), dirty: false };
const RANGES = { at: 2.5, rot: Math.PI, s: 3, r: 1.5, len: 3, r0: 0.6, r1: 0.6, size: 3.5, to: 2.5, off: 1.5, w: 1.5, h: 2, glow: 5, n: 12, rise: 3, drift: 4, rate: 3, spokes: 8, heat: 1, spread: 2, z: 10, alpha: 1 };
const KIND_FIELDS = { ball: ['r'], eye: ['r'], lamp: ['r', 'glow'], capsule: ['to', 'r0', 'r1'], cyl: ['r', 'r1', 'len', 'spokes'], cone: ['r', 'len'],
  box: ['size'], plate: [], mark: ['w'], flame: ['w', 'h', 'heat'], puffs: ['n', 'r', 'rise', 'drift', 'rate', 'alpha'], sparkle: ['n', 'r', 'spread', 'rate'] };

// ------------------------------------------------------------------ frames
const frames = () => HOST.frames().map((f) => f.fr.contentWindow?.LAB).filter((L) => L?.rig);
// the frame whose model objects the viewport draws: a Living Ink frame when there is one
function host() {
  const fs = HOST.frames().filter((f) => f.fr.contentWindow?.LAB?.rig);
  const liv = fs.find((f) => ['crafted', 'living'].includes(f.over.dir || $('dir').value));
  return (liv || fs[0])?.fr.contentWindow.LAB;
}
const model = () => host()?.rig.models[st.id];
// apply one edit to the same model in every frame (each frame is its own game with its own copy)
function edit(fn) {
  for (const L of frames()) { const m = L.rig.models[st.id]; if (m) { fn(m); L.rig.touch(st.id); } }
  st.dirty = true; $('mdDirty').hidden = false;
}
// parts as drawn (kits expanded); a kit part's edits go to its instance's "over" (this model only, the kit stays)
const flat = () => host()?.rig.parts(st.id) || [];
const partOf = (_m, id) => flat().find((p) => p.id === id);
function setField(pid, fn) {
  const cur = { ...partOf(null, pid) };
  edit((m) => {
    const real = m.parts.find((p) => p.id === pid);
    if (real) return fn(real, cur);
    const [inst, inner] = pid.split('.'), ip = m.parts.find((p) => p.id === inst);
    if (ip) fn(((ip.over ||= {})[inner] ||= {}), cur);
  });
}

// ------------------------------------------------------------------ open
export async function openModel(id) {
  const L = host();
  id = L?.rig.modelFor?.(id) ?? id;   // an event's catalog entry opens its first character
  if (!L || !L.rig.models[id]) return false;
  st.id = id; st.sel = null; st.t = 0; st.dirty = false; $('mdDirty').hidden = true;
  const m = L.rig.models[id];
  st.snapshot = JSON.stringify(m, (k, v) => (k === '_rev' ? undefined : v));
  st.clip = m.clip || Object.keys(m.clips || {})[0] || null;
  st.yaw = m.cam?.yaw ?? 0.3; st.pitch = m.cam?.pitch ?? 0.16; st.zoom = 1; st.panX = 0; st.panY = 0;
  $('mdSel').value = id;
  $('mdClip').textContent = ''; for (const c of Object.keys(m.clips || {})) $('mdClip').append(new Option(c, c)); $('mdClip').value = st.clip;
  $('mdOldNote').textContent = L.rig.list().find((x) => x.id === id)?.old ? '' : '(no previous painting)';
  HOST.showModels();
  HOST.setHash('model', id);
  panel();
  return true;
}

// ------------------------------------------------------------------ drawing
function viewOpts(extra = {}) { return { t: st.t, clip: st.clip, yaw: st.yaw, pitch: st.pitch, select: st.sel, ...extra }; }
function backdrop(g, w, h, gy) {
  g.fillStyle = '#e8f0ef'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d7e4cf'; g.fillRect(0, gy, w, h - gy);
  g.strokeStyle = 'rgba(70,55,79,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, gy + 0.5); g.lineTo(w, gy + 0.5); g.stroke();
}
function viewport(cv, which) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, L = host();
  // cameos stand on the cameo ground line (y = 0.6); event characters on their feet (y = 0) and may ask for a wider frame
  const m = L.rig.models[st.id], gU = m.ground ?? 0.6, ppu = 95 * st.zoom * (m.viewScale ?? 1), ox = w / 2 + st.panX;
  const gy = gU === 0.6 ? h * 0.52 + st.panY + 0.6 * ppu : h * 0.82 + st.panY, oy = gy - gU * ppu;
  backdrop(g, w, h, gy);
  // a soft contact shadow, the same for both versions
  g.fillStyle = 'rgba(70,55,79,.16)'; g.beginPath(); g.ellipse(ox, gy, ppu * 1.5, ppu * 0.12, 0, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(ox, oy); g.scale(ppu, ppu);
  if (which === 'old') { if (!L.rig.drawOld(g, st.id, st.t, st.clip)) { g.restore(); g.fillStyle = '#7a6a80'; g.font = '13px Segoe UI'; g.fillText('No previous painting for this asset', 20, 30); return; } }
  else L.rig.draw(g, st.id, viewOpts(st.sil ? { flat: '#46374f', select: null } : {}));
  g.restore();
  if (which === 'new' && st.pivots && !st.sil) {
    for (const p of L.rig.pivots(st.id, viewOpts())) {
      const x = ox + p.x * ppu, y = oy + p.y * ppu, on = p.id === st.sel;
      g.fillStyle = on ? '#e0a94a' : 'rgba(255,255,255,.85)'; g.strokeStyle = on ? '#46374f' : 'rgba(70,55,79,.55)'; g.lineWidth = on ? 2 : 1;
      g.beginPath(); g.arc(x, y, on ? 5 : 3, 0, Math.PI * 2); g.fill(); g.stroke();
      if (on) { g.fillStyle = '#46374f'; g.font = '11px Segoe UI'; g.fillText(p.id, x + 7, y - 6); }
    }
  }
  return { ppu, ox, oy };
}
// both versions at the size the player sees them (this frame's dock), optionally magnified with hard pixels
const gameCv = document.createElement('canvas');
function gameStrip(cv) {
  const L = host(), g = cv.getContext('2d'), w = cv.width, h = cv.height;
  const px = L.rig.gameSize(st.id), mag = st.mag;
  const cw = Math.ceil(w / mag), ch = Math.ceil(h / mag);
  gameCv.width = cw; gameCv.height = ch;
  const q = gameCv.getContext('2d'), gy = ch * 0.72;
  backdrop(q, cw, ch, gy);
  for (const [which, x] of [['old', cw * 0.27], ['new', cw * 0.73]]) {
    q.fillStyle = 'rgba(70,55,79,.16)'; q.beginPath(); q.ellipse(x, gy, px * 1.4, px * 0.1, 0, 0, Math.PI * 2); q.fill();
    q.save(); q.translate(x, gy - (L.rig.models[st.id].ground ?? 0.6) * px); q.scale(px, px);
    if (which === 'old') L.rig.drawOld(q, st.id, st.t, st.clip); else L.rig.draw(q, st.id, { t: st.t, clip: st.clip });
    q.restore();
  }
  g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h); g.drawImage(gameCv, 0, 0, cw * mag, ch * mag);
  g.fillStyle = '#46374f'; g.font = '11px Segoe UI';
  g.fillText(`Previous · ${px.toFixed(0)} px per unit (this dock)`, 8, 14); g.fillText('Living Ink', w * 0.5 + 8, 14);
}
let vpNew = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - st.last) / 1000); st.last = now;
  if ($('model').hidden || !st.id || !host()) return;
  if (st.play) { st.t += dt * st.speed; if (st.t > +$('mdT').max) st.t = 0; $('mdT').value = st.t; }
  $('mdTOut').textContent = st.t.toFixed(2) + ' s';
  if (st.compare) viewport($('mdOld'), 'old');
  $('mdOldWrap').hidden = !st.compare;
  vpNew = viewport($('mdNew'), 'new');
  gameStrip($('mdGame'));
}
requestAnimationFrame(frame);

// ------------------------------------------------------------------ viewport input: drag turns, wheel zooms, click picks,
// shift-drag pans, alt-drag (or Move) carries the selected part's pivot across the picture plane
function bindViewport(cv) {
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
    const move = (e.altKey || $('mdMove').checked) && st.sel;
    if (!move && vpNew && st.pivots) {
      let best = null, bd = 12;
      for (const p of host().rig.pivots(st.id, viewOpts())) { const d = Math.hypot(vpNew.ox + p.x * vpNew.ppu - x, vpNew.oy + p.y * vpNew.ppu - y); if (d < bd) { bd = d; best = p.id; } }
      if (best) { select(best); }
    }
    drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, pitch: st.pitch, panX: st.panX, panY: st.panY, pan: e.shiftKey, move };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.move) { movePivot(dx - (drag.mx || 0), dy - (drag.my || 0)); drag.mx = dx; drag.my = dy; return; }
    if (drag.pan) { st.panX = drag.panX + dx; st.panY = drag.panY + dy; return; }
    st.yaw = drag.yaw + dx * 0.012; st.pitch = Math.max(-1.2, Math.min(1.45, drag.pitch + dy * 0.01));
    $('mdYaw').value = st.yaw; $('mdPitch').value = st.pitch;
  });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = Math.max(0.25, Math.min(6, st.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); $('mdZoom').value = st.zoom; }, { passive: false });
}
// moving a pivot: find how a unit change of `at` x/y/z moves it on screen, then solve for the drag (least squares)
function movePivot(dx, dy) {
  const L = host(), p = partOf(null, st.sel); if (!p) return;
  const where = () => L.rig.pivots(st.id, viewOpts()).find((q) => q.id === st.sel);
  // a pivot moves with its parent's frame: measure how a unit change of each `at` axis moves it on screen
  const base = where(), J = [], at0 = (p.at || [0, 0, 0]).slice();
  const probe = (v) => { const m = L.rig.models[st.id], real = m.parts.find((q) => q.id === st.sel);
    if (real) real.at = v; else { const [inst, inner] = st.sel.split('.'); const ip = m.parts.find((q) => q.id === inst); ((ip.over ||= {})[inner] ||= {}).at = v; }
    L.rig.touch(st.id); };
  for (let i = 0; i < 3; i++) { const v = at0.slice(); v[i] += 0.01; probe(v); const q = where(); J.push([(q.x - base.x) / 0.01, (q.y - base.y) / 0.01]); }
  probe(at0);
  const sx = dx / vpNew.ppu, sy = dy / vpNew.ppu;
  // minimal-norm solution of J^T d = s (2 equations, 3 unknowns)
  const A = [[0, 0], [0, 0]];
  for (const j of J) { A[0][0] += j[0] * j[0]; A[0][1] += j[0] * j[1]; A[1][1] += j[1] * j[1]; }
  A[1][0] = A[0][1];
  const det = A[0][0] * A[1][1] - A[0][1] * A[1][0]; if (Math.abs(det) < 1e-9) return;
  const l0 = (A[1][1] * sx - A[0][1] * sy) / det, l1 = (A[0][0] * sy - A[1][0] * sx) / det;
  const d = J.map((j) => j[0] * l0 + j[1] * l1);
  setField(st.sel, (h) => { h.at = at0.map((v, i) => +(v + d[i]).toFixed(4)); });
  panel(true);
}

// ------------------------------------------------------------------ the side panel: parts, fields, materials, channels
function select(id) { st.sel = id; panel(); }
function numRow(label, get, set, range, step = 0.01) {
  const row = document.createElement('div'); row.className = 'mdRow';
  const lb = document.createElement('span'); lb.textContent = label;
  const sl = document.createElement('input'); sl.type = 'range'; sl.min = -range; sl.max = range; sl.step = step;
  if (['n', 'spokes', 'glow', 'r', 'r0', 'r1', 'len', 'rate', 'rise', 'w', 'h', 'heat', 'alpha', 'spread'].includes(label.split(' ')[0])) sl.min = 0;
  const nb = document.createElement('input'); nb.type = 'number'; nb.step = step;
  const v = get(); sl.value = v; nb.value = +(+v).toFixed(3);
  const apply = (val) => { const x = +val; if (!Number.isFinite(x)) return; set(x); sl.value = x; nb.value = +x.toFixed(3); };
  sl.oninput = () => apply(sl.value); nb.onchange = () => apply(nb.value);
  row.append(lb, sl, nb);
  return row;
}
function vecRows(box, label, p, key, n, range, def) {
  for (let i = 0; i < n; i++) {
    const ax = 'xyz'[i];
    box.append(numRow(`${label} ${ax}`, () => (Array.isArray(p[key]) ? p[key][i] : (p[key] ?? def[i])),
      (x) => setField(p.id, (h, cur) => { let v = h[key] ?? cur[key]; v = Array.isArray(v) ? v.slice() : typeof v === 'number' ? [v, v, v] : def.slice(); v[i] = x; h[key] = v; }), range));
  }
}
function panel(valuesOnly = false) {
  const m = model(); if (!m) return;
  if (!valuesOnly) {
    const list = $('mdParts'); list.textContent = '';
    const depth = (p) => (p.parent ? 1 + depth(partOf(m, p.parent) || {}) : 0);
    for (const p of flat()) {
      const b = document.createElement('button'); b.className = 'mdPart' + (p.id === st.sel ? ' on' : '') + (p.hide ? ' off' : '');
      b.style.paddingLeft = 6 + depth(p) * 12 + 'px'; b.innerHTML = `${p._inner ? p._inner : p.id} <i>${p.kit ? 'kit ' + p.kit : p.kind}${p.mat ? ' · ' + p.mat : ''}${p.over || (p._kit && m.parts.find((q) => q.id === p._kit)?.over?.[p._inner]) ? ' · edited' : ''}</i>`;
      b.onclick = () => select(p.id);
      list.append(b);
    }
  }
  const box = $('mdFields'); box.textContent = '';
  const p = st.sel && partOf(m, st.sel);
  if (p) {
    const h = document.createElement('h4'); h.textContent = p.id + ' · ' + (p.kit ? 'kit ' + p.kit : p.kind) + (p._kit ? ' (kit part: edits apply to this model only)' : ''); box.append(h);
    const vis = document.createElement('label'); vis.innerHTML = '<input type="checkbox"> hidden'; vis.querySelector('input').checked = !!p.hide;
    vis.querySelector('input').onchange = (e) => { setField(p.id, (hh) => { hh.hide = e.target.checked; }); panel(); };
    const ms = document.createElement('select'); for (const k of Object.keys(m.mats)) ms.append(new Option(k, k)); ms.value = p.mat || '';
    ms.onchange = () => { setField(p.id, (hh) => { hh.mat = ms.value; }); panel(); };
    const ml = document.createElement('label'); ml.append('material ', ms); box.append(ml, vis);
    vecRows(box, 'at', p, 'at', 3, RANGES.at, [0, 0, 0]);
    vecRows(box, 'rot', p, 'rot', 3, RANGES.rot, [0, 0, 0]);
    box.append(numRow('s', () => (Array.isArray(p.s) ? p.s[0] : p.s ?? 1), (x) => setField(p.id, (hh) => { hh.s = x; }), RANGES.s));
    for (const f of KIND_FIELDS[p.kind] || []) {
      if (f === 'to' || f === 'size' || (f === 'r' && Array.isArray(p.r))) vecRows(box, f, p, f, 3, RANGES[f], f === 'to' ? [0, 0.5, 0] : f === 'size' ? [0.4, 0.4, 0.4] : [0.2, 0.2, 0.2]);
      else box.append(numRow(f, () => p[f] ?? 0, (x) => setField(p.id, (hh) => { hh[f] = x; }), RANGES[f] || 2, ['n', 'spokes'].includes(f) ? 1 : 0.01));
    }
    box.append(numRow('z (draw order)', () => p.z || 0, (x) => setField(p.id, (hh) => { hh.z = x; }), RANGES.z, 1));
    channels(box, m, p);
  } else {
    box.innerHTML = '<p class="hint">Click a part in the list or a pivot dot in the viewport. Drag the viewport to turn the model, wheel to zoom, Shift-drag to pan, Alt-drag (or tick Move) to carry the selected pivot.</p>';
  }
  mats(m);
}
function channels(box, m, p) {
  const h = document.createElement('h4'); h.textContent = `Animation · ${st.clip || 'no clip'}`; box.append(h);
  if (!st.clip) return;
  const ch = m.clips[st.clip].ch[p.id] || {};
  for (const [k, spec] of Object.entries(ch)) {
    const row = document.createElement('div'); row.className = 'mdChan';
    const name = Array.isArray(spec) ? spec[0] : 'const';
    row.innerHTML = `<b>${k}</b> <i>${name}</i>`;
    const params = Array.isArray(spec) ? (name === 'keys' ? [] : spec.slice(1)) : [spec];
    const labels = name === 'spin' ? ['rate'] : ['amp', 'hz', 'phase', 'bias'];
    params.forEach((v, i) => {
      const nb = document.createElement('input'); nb.type = 'number'; nb.step = 0.01; nb.value = v; nb.title = labels[i] || '';
      nb.onchange = () => edit((mm) => { const s = mm.clips[st.clip].ch[p.id][k]; if (Array.isArray(s)) s[i + 1] = +nb.value; else mm.clips[st.clip].ch[p.id][k] = +nb.value; });
      row.append(nb);
    });
    const del = document.createElement('button'); del.textContent = '×'; del.title = 'remove this channel';
    del.onclick = () => { edit((mm) => { delete mm.clips[st.clip].ch[p.id][k]; }); panel(); };
    row.append(del); box.append(row);
  }
  const add = document.createElement('div'); add.className = 'mdChan';
  const tg = document.createElement('select'); for (const k of ['rz', 'rx', 'ry', 'x', 'y', 'z', 's', 'sx', 'sy']) tg.append(new Option(k, k));
  const fn = document.createElement('select'); for (const k of ['sin', 'spin', 'abs']) fn.append(new Option(k, k));
  const b = document.createElement('button'); b.textContent = '+ channel';
  b.onclick = () => { edit((mm) => { const c = mm.clips[st.clip].ch; (c[p.id] ||= {})[tg.value] = fn.value === 'spin' ? ['spin', 3] : [fn.value, 0.2, 1, 0, 0]; }); panel(); };
  add.append(tg, fn, b); box.append(add);
}
function mats(m) {
  const box = $('mdMats'); box.textContent = '';
  for (const [id, d] of Object.entries(m.mats)) {
    const row = document.createElement('div'); row.className = 'mdMat';
    const c = document.createElement('input'); c.type = 'color'; const hex = (d.base || '#cccccc')[0] === '#';
    c.value = hex ? d.base : '#cccccc'; c.disabled = !hex; c.title = hex ? 'base colour' : 'palette colour ' + d.base;
    c.oninput = () => edit((mm) => { mm.mats[id].base = c.value; });
    const gl = document.createElement('input'); gl.type = 'range'; gl.min = 0; gl.max = 1; gl.step = 0.05; gl.value = d.gloss || 0; gl.title = 'gloss';
    gl.oninput = () => edit((mm) => { mm.mats[id].gloss = +gl.value; });
    const nm = document.createElement('span'); nm.textContent = id + (d.glow ? ' ✦' : '');
    nm.onclick = () => { st.sel = null; for (const p of flat()) if (p.mat === id) { st.sel = p.id; break; } panel(); };
    row.append(c, nm, gl); box.append(row);
  }
}

// ------------------------------------------------------------------ toolbar
export function installModels() {
  bindViewport($('mdNew'));
  $('mdPlay').onclick = () => { st.play = !st.play; $('mdPlay').textContent = st.play ? '❚❚' : '▶'; };
  $('mdT').oninput = () => { st.play = false; $('mdPlay').textContent = '▶'; st.t = +$('mdT').value; };
  $('mdSpeed').oninput = () => { st.speed = +$('mdSpeed').value; };
  $('mdClip').onchange = () => { st.clip = $('mdClip').value; panel(); };
  $('mdYaw').oninput = () => { st.yaw = +$('mdYaw').value; };
  $('mdPitch').oninput = () => { st.pitch = +$('mdPitch').value; };
  $('mdZoom').oninput = () => { st.zoom = +$('mdZoom').value; };
  for (const [b, yaw, pitch] of [['mdSide', 0, 0.05], ['mdThree', 0.55, 0.22], ['mdFront', Math.PI / 2, 0.1], ['mdTop', 0.3, 1.2], ['mdGameV', null, null]]) {
    $(b).onclick = () => { const m = model(); st.yaw = yaw ?? m.cam?.yaw ?? 0.3; st.pitch = pitch ?? m.cam?.pitch ?? 0.16; $('mdYaw').value = st.yaw; $('mdPitch').value = st.pitch; };
  }
  $('mdCompare').onchange = () => { st.compare = $('mdCompare').checked; };
  $('mdPiv').onchange = () => { st.pivots = $('mdPiv').checked; };
  $('mdSil').onchange = () => { st.sil = $('mdSil').checked; };
  $('mdMag').onchange = () => { st.mag = +$('mdMag').value; };
  $('mdSel').onchange = () => openModel($('mdSel').value);
  $('mdScene').onclick = () => { for (const L of frames()) L.rig.scene(st.id, st.t, st.play); HOST.log(`${st.id}: running in every frame from ${st.t.toFixed(2)} s` + (st.play ? '' : ' (held: scrub, then press again)')); };
  $('mdVersions').onclick = () => HOST.setPreset('versions');
  $('mdCopy').onclick = () => { navigator.clipboard?.writeText(fileText()); HOST.log(st.id + ': model JSON copied'); };
  $('mdRevert').onclick = () => { if (!st.snapshot) return; const d = JSON.parse(st.snapshot); for (const L of frames()) L.rig.replace(st.id, d); st.dirty = false; $('mdDirty').hidden = true; panel(); HOST.log(st.id + ': reverted to the file'); };
  $('mdSave').onclick = save;
  const L = host();
  if (L) { $('mdSel').textContent = ''; for (const it of L.rig.list()) $('mdSel').append(new Option(`${it.name} (${it.id})`, it.id)); }
}
// the file layout artists read: one material, part or channel set per line
function fmt(m) {
  const j = (v) => JSON.stringify(v), keys = Object.keys(m).filter((k) => k !== '_rev'), out = ['{'];
  keys.forEach((k, i) => {
    const v = m[k], c = i < keys.length - 1 ? ',' : '';
    if (k === 'mats') out.push('  "mats": {\n' + Object.entries(v).map(([a, b]) => `    ${j(a)}: ${j(b)}`).join(',\n') + '\n  }' + c);
    else if (k === 'parts') out.push('  "parts": [\n' + v.map((p) => '    ' + j(p)).join(',\n') + '\n  ]' + c);
    else if (k === 'clips') out.push('  "clips": {\n' + Object.entries(v).map(([n, cl]) => `    ${j(n)}: { ` + Object.entries(cl).filter(([x]) => x !== 'ch').map(([x, y]) => `${j(x)}: ${j(y)}, `).join('') +
      '"ch": {\n' + Object.entries(cl.ch || {}).map(([pid, ch]) => `      ${j(pid)}: ${j(ch)}`).join(',\n') + '\n    } }').join(',\n') + '\n  }' + c);
    else out.push(`  ${j(k)}: ${j(v)}${c}`);
  });
  out.push('}');
  return out.join('\n');
}
function fileText() {
  return '// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.\nexport default ' + fmt(model()) + ';\n';
}
async function save() {
  const r = await fetch('/api/lab/model', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CD-Lab': '1' }, body: JSON.stringify({ id: st.id, text: fileText() }) }).catch(() => null);
  if (r?.ok) { st.snapshot = JSON.stringify(model(), (k, v) => (k === '_rev' ? undefined : v)); st.dirty = false; $('mdDirty').hidden = true; HOST.log(`${st.id}: saved to public/js/models/${st.id}.js (the game loads it on its next start)`); }
  else HOST.log(`${st.id}: saving needs the dev server started with CD_LAB_WRITE=1 (status ${r?.status ?? 'offline'}). Use Copy JSON instead.`);
}
export const hasModel = (id) => !!(host()?.rig.modelFor?.(id) ?? host()?.rig.models[id]);
