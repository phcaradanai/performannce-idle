// Canvas layers retain their original draw order. Only a selected subject and
// nearby foreground props need scratch surfaces. Pixel tests use small alpha
// samples from those surfaces, never the game canvas.
import { cam, Pc } from './cam.js';
import { WORKSHOP } from './artdir.js';

const SAMPLE = 80;
const AUTO_SECONDS = 6;
const REST = 0.012;
const memory = new Map();
const eventStarts = new WeakMap();
let projection = '';
let clock = 0;
let current = [];
let frame = null;
let layerCanvas, probe;

export function worldBox(x, z, half, rise, drop = 0.6, y = 0) {
  const [sx, sy] = Pc(x, z, y);
  const s = cam.ks;
  return [sx - half * s, sy - rise * s, sx + half * s, sy + drop * s];
}

export function boundsOf(points, padding = 0) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [x, y] of points) {
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  return [left - padding, top - padding, right + padding, bottom + padding];
}

const intersects = (a, b, pad = 0) =>
  a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;
const contains = (r, x, y) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];

export function coveredPixels(actor, cover) {
  let mask = null;
  for (let i = 3; i < actor.length; i += 4) {
    if (actor[i] < 112 || cover[i] < 82) continue;
    mask ||= new Uint8Array(actor.length / 4);
    mask[i >> 2] = 1;
  }
  return mask;
}

export function revealOpacity(from, covered, dt, reduced) {
  const to = covered ? 1 : 0;
  if (reduced) return to;
  const next = to + (from - to) * Math.exp(-Math.min(0.15, dt) * (covered ? 20 : 10));
  return Math.abs(to - next) < REST ? to : next;
}

const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reduceFocusMotion = () => !!motion?.matches;

export function beginOcclusion(items, selected, focusActive, dt) {
  const view = [cam.edge, cam.W, cam.H, cam.dpr].join('/');
  const resized = projection !== '' && view !== projection;
  if (resized || (selected && frame && selected !== frame.selected)) memory.clear();
  projection = view;
  clock += dt;
  current = [];
  // An active selection owns the reveal, even when its painter is out of view.
  const event = focusActive ? null : items.find(it => it.occlusion?.event)?.occlusion.event;
  const previousEvent = frame?.event;
  if (focusActive && previousEvent && eventStarts.has(previousEvent)) eventStarts.set(previousEvent, -Infinity);
  const auto = event && clock - (eventStarts.get(event) ?? clock) < AUTO_SECONDS ? event : null;
  const subjects = new Map();
  for (const it of items) {
    const data = it.occlusion;
    if (!data || (selected ? data.id !== selected : !auto || data.event !== auto)) continue;
    subjects.set(it, data.bounds());
  }
  // Workshop Ink: people only make way for people. When a building or place is the subject, the villagers, guards and
  // guests in front of it are what is happening there (a market crowd, a dance), so they stay whole and sharp.
  const keepFigures = WORKSHOP && !!selected && ![...subjects.keys()].some((it) => it.occlusion.figure);
  frame = { selected, subjects, painted: [], dt, snap: resized || reduceFocusMotion(), event: auto, reveal: new Map(), keepFigures };
  return frame;
}

export const hasOcclusionWork = () => frame?.subjects.size > 0 || memory.size > 0;

function surface(ctx, box) {
  const m = ctx.getTransform(), { width, height } = ctx.canvas;
  const limitX = Math.min(width, Math.ceil(cam.W * cam.dpr));
  const limitY = Math.min(height, Math.ceil(cam.H * cam.dpr));
  const left = Math.max(0, Math.floor(box[0] * m.a + m.e)), top = Math.max(0, Math.floor(box[1] * m.d + m.f));
  const right = Math.min(limitX, Math.ceil(box[2] * m.a + m.e)), bottom = Math.min(limitY, Math.ceil(box[3] * m.d + m.f));
  const w = right - left, h = bottom - top;
  if (w <= 0 || h <= 0) return null;
  layerCanvas ||= document.createElement('canvas');
  if (layerCanvas.width < w || layerCanvas.height < h) {
    layerCanvas.width = Math.ceil(Math.max(layerCanvas.width, w) / 32) * 32;
    layerCanvas.height = Math.ceil(Math.max(layerCanvas.height, h) / 32) * 32;
  }
  const g = layerCanvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.setTransform(m.a, 0, 0, m.d, m.e - left, m.f - top);
  return { g, left, top, w, h, m };
}

function sample(layer, r = layer) {
  probe ||= document.createElement('canvas');
  if (probe.width !== SAMPLE || probe.height !== SAMPLE) { probe.width = SAMPLE; probe.height = SAMPLE; }
  const g = probe.getContext('2d', { willReadFrequently: true });
  const nw = Math.min(SAMPLE, r.w), nh = Math.min(SAMPLE, r.h), sx = nw / r.w, sy = nh / r.h;
  g.clearRect(0, 0, nw, nh);
  g.drawImage(layerCanvas, 0, 0, layer.w, layer.h, (layer.left - r.left) * sx, (layer.top - r.top) * sy, layer.w * sx, layer.h * sy);
  return { nw, nh, pixels: g.getImageData(0, 0, nw, nh).data };
}

function silhouette(layer, it, hit) {
  const frameBox = it.occlusion.frame?.();
  const { m } = layer;
  const rect = frameBox ? {
    left: Math.max(layer.left, Math.floor(frameBox[0] * m.a + m.e)),
    top: Math.max(layer.top, Math.floor(frameBox[1] * m.d + m.f)),
  } : layer;
  if (frameBox) {
    rect.w = Math.min(layer.left + layer.w, Math.ceil(frameBox[2] * m.a + m.e)) - rect.left;
    rect.h = Math.min(layer.top + layer.h, Math.ceil(frameBox[3] * m.d + m.f)) - rect.top;
  }
  if (rect.w <= 0 || rect.h <= 0) return;
  const { nw, nh, pixels } = sample(layer, rect);
  let x0 = nw, y0 = nh, x1 = -1, y1 = -1;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    if (pixels[(y * nw + x) * 4 + 3] < 112) continue;
    x0 = Math.min(x, x0); x1 = Math.max(x, x1);
    y0 = Math.min(y, y0); y1 = Math.max(y, y1);
  }
  if (x1 < 0) return;
  const { left, top, w, h } = rect;
  const sx = w / nw, sy = h / nh;
  const box = [(left + x0 * sx - m.e) / m.a, (top + y0 * sy - m.f) / m.d,
    (left + (x1 + 1) * sx - m.e) / m.a, (top + (y1 + 1) * sy - m.f) / m.d];
  return { it, hit, box, left, top, w, h, m, nw, nh, pixels, covers: [] };
}

function cut(layer, box, amount, whole) {
  const { g, m, left, top, w, h } = layer;
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = amount * 0.989;
  g.fillStyle = '#000';
  if (whole) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillRect(0, 0, w, h);
    return;
  }
  const pad = Math.max(2.2, Math.min(5, cam.ks * 0.2));
  g.setTransform(m.a, 0, 0, m.d, m.e - left, m.f - top);
  g.filter = `blur(${Math.max(1.5, pad * m.a * 0.64)}px)`;
  g.beginPath();
  g.roundRect(box[0] - pad, box[1] - pad, box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad, pad);
  g.fill();
  g.filter = 'none';
  // A second transparent pass brings narrow silhouettes and stacked covers to the same readable floor.
  g.globalAlpha = amount * 0.92 * (1 - amount * 0.9);
  g.fill();
}

export function paintOcclusionItem(ctx, it, hits) {
  const data = it.occlusion;
  if (!data || !hasOcclusionWork()) { it.fn(ctx); return; }
  const target = frame.subjects.get(it);
  if (!target && data.figure && frame.keepFigures) { memory.delete(data.key); it.fn(ctx); return; }
  const saved = data.cover && memory.get(data.key);
  if (!target && !data.cover) { it.fn(ctx); return; }
  const box = target || data.bounds();
  const candidates = target ? [] : frame.painted.filter(subject => intersects(box, subject.box));
  if (!target && !saved && !candidates.length) { it.fn(ctx); return; }
  const layer = surface(ctx, box);
  if (!layer) { it.fn(ctx); return; }
  const start = hits.length;
  it.fn(layer.g);
  layer.g.restore();
  if (target) {
    const hit = hits.slice(start).find(h => data.hit ? data.hit(h) : true)
      || (data.hit && hits.find(data.hit));
    if (data.mask) {
      // Ground that belongs to the subject but is painted in the ground pass (a mine's loop of track) counts as its shape
      // for what must clear in front of it. It is added only after the layer is on the canvas, so it is never painted twice.
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(layerCanvas, 0, 0, layer.w, layer.h, layer.left, layer.top, layer.w, layer.h);
      ctx.restore();
      const { g, m, left, top } = layer;
      g.save(); g.setTransform(m.a, 0, 0, m.d, m.e - left, m.f - top); data.mask(g); g.restore();
      const shape = silhouette(layer, it, hit);
      if (shape) frame.painted.push(shape);
      return;
    }
    const shape = silhouette(layer, it, hit);
    if (shape) frame.painted.push(shape);
  } else {
    const states = saved || new Map();
    for (const subject of candidates) {
      const covered = coveredPixels(subject.pixels, sample(layer, subject).pixels);
      if (!covered) continue;
      if (frame.event && !eventStarts.has(frame.event)) eventStarts.set(frame.event, clock);
      const key = subject.it.occlusion.key;
      const state = states.get(key) || { amount: 0 };
      state.box = subject.box;
      state.last = clock;
      states.set(key, state);
      subject.covers.push(covered);
    }
    let whole = 0;
    layer.g.save();
    for (const [key, state] of states) {
      // A brief hold bridges holes in a moving branch. Reduced motion changes states immediately.
      const keep = clock - state.last <= (frame.snap ? 0 : 0.095);
      state.amount = revealOpacity(state.amount, keep, frame.dt, frame.snap);
      if (state.amount === 0) { states.delete(key); continue; }
      if (data.cover === 'whole') whole = Math.max(whole, state.amount);
      else cut(layer, state.box, state.amount, false);
      frame.reveal.set(data.key, Math.max(frame.reveal.get(data.key) || 0, state.amount));
    }
    if (whole) cut(layer, null, whole, true);
    layer.g.restore();
    if (states.size) memory.set(data.key, states);
    else memory.delete(data.key);
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layerCanvas, 0, 0, layer.w, layer.h, layer.left, layer.top, layer.w, layer.h);
  ctx.restore();
}

export function endOcclusion(hits) {
  for (const key of memory.keys()) if (!frame.reveal.has(key)) memory.delete(key);
  current = frame.painted.filter(s => s.covers.length);
  if (frame.event) {
    for (const s of current) if (!s.hit) s.hit = hits.find(h => h.kind === 'celeb' && h.ref === frame.event.id);
  }
}

// Scene coordinates, tested against both silhouettes. The usual hit resolver
// remains in charge even one pixel outside the revealed subject.
export function hitTestReveal(x, y) {
  for (let i = current.length - 1; i >= 0; i--) {
    const s = current[i];
    if (!s.hit || !contains(s.box, x, y)) continue;
    const ix = Math.floor(((x * s.m.a + s.m.e) - s.left) * s.nw / s.w);
    const iy = Math.floor(((y * s.m.d + s.m.f) - s.top) * s.nh / s.h);
    if (s.covers.some(mask => mask[iy * s.nw + ix])) return s.hit;
  }
  return null;
}

export const occlusionSnapshot = () => ({
  targets: frame?.painted.map(s => ({
    key: s.it.occlusion.id, hit: s.hit?.kind, box: s.box, covered: s.covers.length,
  })) || [],
  covers: [...(frame?.reveal || [])].map(([key, opacity]) => [typeof key === 'string' ? key : (key.seed != null ? (key.kind || 'sprite') + ':' + key.seed : key.kind || 'model'), opacity]),
  automatic: frame?.event?.id || null,
});
