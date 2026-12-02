// Scenery for the expedition pane, painted to the same standard as the kingdom: ridges that fade into the sky,
// lit and shaded forms, small details that reward a second look, and light that belongs to each realm.
import { PAL, alpha, mixHex, shade, tint, TAU, H as harm } from './util.js';
import { drawGlow } from './art.js';
import { atm } from './atmos.js';

const wrap = (i, gap, off, W, m = 60) => (((i * gap + 30 - off) % (W + m * 2)) + W + m * 2) % (W + m * 2) - m;   // a repeating column that scrolls with the journey
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

// a ridge: smooth bezier-like skyline filled with a vertical gradient (lit top, deeper foot) and a soft rim of light along its crest
export function ridge(g, x, W, base, h, col, off, f, biome, sky, haze = 0.3) {
  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const u = i / N, wx = u * W + off;
    let yy = base - Math.abs(Math.sin(wx * 0.02 * f) * 0.6 + Math.sin(wx * 0.047 * f) * 0.4) * h * 0.72;
    if (biome === 'desert') yy = base - Math.pow(0.5 + 0.5 * Math.sin(wx * 0.015 * f), 1.4) * h * 0.65;
    if (biome === 'peaks') yy = base - Math.abs(((wx * 0.015 * f) % 2) - 1) * h * 0.95;
    if (biome === 'cavern') yy = base - h * 0.25 - Math.abs(Math.sin(wx * 0.04)) * h * 0.28;
    pts.push([x + u * W, yy]);
  }
  const top = Math.min(...pts.map((p) => p[1]));
  const gr = g.createLinearGradient(0, top, 0, base + h);
  const lit = mixHex(col, sky, haze);
  gr.addColorStop(0, tint(lit, 0.12)); gr.addColorStop(0.55, lit); gr.addColorStop(1, mixHex(col, sky, haze * 0.4));
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x, base + h);
  pts.forEach(([px, py], i) => { if (!i) g.lineTo(px, py); else { const [qx, qy] = pts[i - 1]; g.quadraticCurveTo(qx, qy, (qx + px) / 2, (qy + py) / 2); } });
  g.lineTo(x + W, base + h); g.closePath(); g.fill();
  g.strokeStyle = alpha(tint(lit, 0.5), 0.55); g.lineWidth = 1.2; g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
  // peaks get a shaded face and a snow cap
  if (biome === 'peaks') {
    g.fillStyle = alpha(shade(col, 0.25), 0.28);
    for (let i = 1; i < N; i++) { const [px, py] = pts[i], [qx, qy] = pts[i - 1]; if (py < qy && py < (pts[i + 1] || pts[i])[1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + (qx - px) * 0.0 + 14, py + (base + h - py) * 0.5); g.lineTo(px - 2, base + h - 6); g.closePath(); g.fill(); g.fillStyle = alpha('#ffffff', 0.85); poly(g, [[px, py], [px - 9, py + 11], [px - 3, py + 9], [px, py + 14], [px + 4, py + 9], [px + 10, py + 12]]); g.fill(); g.fillStyle = alpha(shade(col, 0.25), 0.28); } }
  }
}
// a band of mist that lies in the valley
function mist(g, x, W, y, h, col, a) {
  const gr = g.createLinearGradient(0, y - h, 0, y + h);
  gr.addColorStop(0, alpha(col, 0)); gr.addColorStop(0.5, alpha(col, a)); gr.addColorStop(1, alpha(col, 0));
  g.fillStyle = gr; g.fillRect(x, y - h, W, h * 2);
}

function cottage(g, hx, gy, hh, i, t, night) {
  const hw = hh * 1.3, wall = harm(['#f3e7d5', '#efd9c0', '#e9e2d6'][i % 3]), roof = [PAL.coral, PAL.teal, PAL.lavender][i % 3];
  g.fillStyle = 'rgba(59,46,69,0.16)'; ell(g, hx + hw / 2 + 4, gy, hw * 0.6, 3.2); g.fill();
  g.fillStyle = wall; g.fillRect(hx, gy - hh, hw, hh);
  g.fillStyle = alpha(shade(wall, 0.3), 0.35); g.fillRect(hx + hw * 0.62, gy - hh, hw * 0.38, hh);   // the side turned from the light
  g.fillStyle = alpha('#8b6e5b', 0.55); g.fillRect(hx, gy - hh * 0.04, hw, hh * 0.04);
  const rg = g.createLinearGradient(0, gy - hh * 1.7, 0, gy - hh); rg.addColorStop(0, tint(roof, 0.2)); rg.addColorStop(1, shade(roof, 0.18));
  g.fillStyle = rg; poly(g, [[hx - 5, gy - hh + 1], [hx + hw / 2, gy - hh * 1.72], [hx + hw + 5, gy - hh + 1]]); g.fill();
  g.strokeStyle = alpha(shade(roof, 0.4), 0.7); g.lineWidth = 1; g.stroke();
  g.fillStyle = shade(roof, 0.35); g.fillRect(hx + hw * 0.7, gy - hh * 1.6, hh * 0.16, hh * 0.4);   // chimney
  const at = atm.t;
  for (let k = 0; k < 3; k++) { const u = ((at * 0.18 + k / 3 + i * 0.3) % 1); g.fillStyle = alpha('#f4efe8', 0.4 * (1 - u)); g.beginPath(); g.arc(hx + hw * 0.78 + Math.sin(u * 5) * 3 + u * 8, gy - hh * 1.65 - u * hh * 0.9, 2 + u * 4, 0, TAU); g.fill(); }
  g.fillStyle = night > 0.2 ? '#ffd98a' : '#f8d288'; g.fillRect(hx + hw * 0.14, gy - hh * 0.72, hw * 0.24, hh * 0.3);
  g.strokeStyle = alpha('#6a4c3c', 0.8); g.lineWidth = 1; g.strokeRect(hx + hw * 0.14, gy - hh * 0.72, hw * 0.24, hh * 0.3);
  g.beginPath(); g.moveTo(hx + hw * 0.26, gy - hh * 0.72); g.lineTo(hx + hw * 0.26, gy - hh * 0.42); g.stroke();
  g.fillStyle = harm('#9e7758'); g.beginPath(); g.roundRect(hx + hw * 0.5, gy - hh * 0.55, hw * 0.2, hh * 0.55, [hw * 0.1, hw * 0.1, 0, 0]); g.fill();
  g.fillStyle = [PAL.rose, PAL.gold, PAL.lavender][i % 3]; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(hx + hw * (0.15 + k * 0.07), gy - hh * 0.4, 1.6, 0, TAU); g.fill(); }
  if (night > 0.2) drawGlow(g, hx + hw * 0.26, gy - hh * 0.57, hh * 0.8, '#ffd98a', 0.5 * night);
}
function tree(g, tx, gy, th, i, col, t) {
  g.fillStyle = 'rgba(59,46,69,0.14)'; ell(g, tx + 3, gy, th * 0.34, 3); g.fill();
  g.fillStyle = harm('#6e5547'); poly(g, [[tx - 3.2, gy], [tx - 1.6, gy - th * 0.7], [tx + 1.6, gy - th * 0.7], [tx + 3.6, gy]]); g.fill();
  g.fillStyle = alpha('#3b2e45', 0.25); g.fillRect(tx + 0.6, gy - th * 0.7, 2.4, th * 0.7);
  const blobs = [[0, -0.86, 0.34], [-0.24, -0.7, 0.27], [0.26, -0.72, 0.28], [0.02, -1.08, 0.24], [-0.14, -0.9, 0.22], [0.2, -0.94, 0.22]];
  for (const [bx, by, br] of blobs) { g.fillStyle = shade(col, 0.22); g.beginPath(); g.arc(tx + bx * th + 1.5, gy + by * th + 2, br * th, 0, TAU); g.fill(); }
  for (const [bx, by, br] of blobs) { const gr = g.createRadialGradient(tx + bx * th - br * th * 0.35, gy + by * th - br * th * 0.4, 1, tx + bx * th, gy + by * th, br * th); gr.addColorStop(0, tint(col, 0.35)); gr.addColorStop(0.7, col); gr.addColorStop(1, shade(col, 0.1)); g.fillStyle = gr; g.beginPath(); g.arc(tx + bx * th, gy + by * th, br * th, 0, TAU); g.fill(); }
  g.fillStyle = alpha(tint(col, 0.6), 0.5); for (let k = 0; k < 5; k++) { ell(g, tx + (((k * 7 + i * 3) % 11) - 5) * th * 0.05, gy - th * (0.75 + (k % 3) * 0.12), th * 0.06, th * 0.035, -0.5); g.fill(); }
  if (i % 3 === 0) { g.fillStyle = PAL.rose; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(tx + (k - 1.5) * th * 0.12, gy - th * (0.7 + (k % 2) * 0.2), 1.5, 0, TAU); g.fill(); } }
}

export function drawBiomeProps(g, biome, x, y, W, H, gy, dist, def, t, night) {
  const at = atm.t;
  const gShadow = (sx, rx) => { g.fillStyle = 'rgba(59,46,69,0.14)'; ell(g, sx, gy, rx, 2.8); g.fill(); };
  if (biome === 'village') {
    for (let i = 0; i < 3; i++) cottage(g, x + wrap(i, W * 0.36, dist * 0.55, W, 50), gy, H * 0.15, i, t, night);
    g.strokeStyle = harm('#d9cbb0'); g.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) { const fx = x + wrap(i + 4, W * 0.5, dist * 0.62, W, 40); g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(fx + k * 7, gy); g.lineTo(fx + k * 7, gy - 8); } g.moveTo(fx, gy - 5); g.lineTo(fx + 35, gy - 5); g.stroke(); }
  } else if (biome === 'forest') {
    for (let i = 0; i < 7; i++) {
      const tx = x + wrap(i, W * 0.2, dist * 0.5, W, 50), th = H * (0.17 + (i % 3) * 0.04);
      tree(g, tx, gy, th, i, i % 2 ? def.mid : mixHex(def.mid, harm('#8bb38e'), 0.55), t);
    }
    for (let i = 0; i < 5; i++) { const mx = x + wrap(i + 9, W * 0.3, dist * 0.8, W, 30); g.fillStyle = harm('#f3e8d6'); g.fillRect(mx - 1, gy - 5, 2.4, 5); g.fillStyle = i % 2 ? PAL.coral : harm('#e8a0b0'); g.beginPath(); g.ellipse(mx, gy - 5, 4.5, 3, 0, Math.PI, 0); g.fill(); g.fillStyle = alpha('#fff', 0.7); g.fillRect(mx - 1.5, gy - 7, 1.4, 1.2); }
    for (let i = 0; i < 6; i++) { const fx = x + ((i * 0.18 + 0.1 + Math.sin(at * 0.3 + i) * 0.02) % 1) * W, fy = gy - H * (0.1 + (i % 3) * 0.07) + Math.sin(at * 1.2 + i * 2) * 4; const a = 0.4 + 0.4 * Math.sin(at * 2 + i * 3); drawGlow(g, fx, fy, 9, '#fff3a8', a * night * 0.8); }
  } else if (biome === 'desert') {
    // rippled dunes, sandstone arches, date palms and a trader's tent
    for (let i = 0; i < 4; i++) { const dx = x + wrap(i, W * 0.34, dist * 0.35, W, 80); const gr = g.createLinearGradient(0, gy - H * 0.14, 0, gy); gr.addColorStop(0, harm('#f1d29c')); gr.addColorStop(1, harm('#d9b078')); g.fillStyle = gr; g.beginPath(); g.moveTo(dx - 90, gy); g.quadraticCurveTo(dx - 20, gy - H * (0.12 + (i % 2) * 0.05), dx + 26, gy - H * 0.04); g.quadraticCurveTo(dx + 60, gy - H * 0.01, dx + 90, gy); g.closePath(); g.fill(); g.strokeStyle = alpha(harm('#c4985c'), 0.45); g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(dx - 60 + k * 10, gy - 2 - k * 3); g.quadraticCurveTo(dx, gy - H * 0.06 + k * 2, dx + 50 - k * 6, gy - 2); g.stroke(); } }
    for (let i = 0; i < 3; i++) {
      const ox = x + wrap(i, W * 0.38, dist * 0.45, W, 60);
      if (i % 3 === 0) { // sandstone arch
        gShadow(ox, 20);
        const ah = H * 0.22; g.fillStyle = harm('#c9965f'); g.fillRect(ox - 14, gy - ah, 8, ah); g.fillRect(ox + 6, gy - ah, 8, ah); g.beginPath(); g.moveTo(ox - 14, gy - ah + 4); g.quadraticCurveTo(ox, gy - ah - 18, ox + 14, gy - ah + 4); g.lineTo(ox + 14, gy - ah + 14); g.quadraticCurveTo(ox, gy - ah - 4, ox - 14, gy - ah + 14); g.closePath(); g.fill(); g.fillStyle = alpha('#fff', 0.16); g.fillRect(ox - 14, gy - ah, 2.4, ah); g.fillStyle = alpha('#7e5a40', 0.3); g.fillRect(ox + 10, gy - ah, 4, ah);
      } else if (i % 3 === 1) { // date palm
        gShadow(ox + 2, 14);
        g.strokeStyle = harm('#7e5a40'); g.lineWidth = 3.4; g.beginPath(); g.moveTo(ox, gy); g.quadraticCurveTo(ox + 7, gy - H * 0.13, ox + 3, gy - H * 0.25); g.stroke(); g.strokeStyle = alpha(harm('#c9a070'), 0.5); g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(ox + k * 0.4 - 2, gy - k * H * 0.04); g.lineTo(ox + k * 0.4 + 2, gy - k * H * 0.04 - 1.5); g.stroke(); }
        for (let a = -3; a <= 3; a++) { g.strokeStyle = harm(a % 2 ? '#5f8f62' : '#6e9a6b'); g.lineWidth = 3; g.beginPath(); g.moveTo(ox + 3, gy - H * 0.25); g.quadraticCurveTo(ox + 3 + a * 9, gy - H * 0.31 - Math.abs(a) * 2, ox + 3 + a * 16, gy - H * 0.22 + Math.abs(a) * 5 + Math.sin(at + a) * 1.2); g.stroke(); }
        g.fillStyle = harm('#a0623a'); g.beginPath(); g.arc(ox + 1, gy - H * 0.24, 2.2, 0, TAU); g.arc(ox + 5, gy - H * 0.235, 2.2, 0, TAU); g.fill();
      } else { // tent
        gShadow(ox + 2, 22);
        g.fillStyle = PAL.coral; poly(g, [[ox - 20, gy], [ox, gy - H * 0.14], [ox + 22, gy]]); g.fill(); g.fillStyle = PAL.cream; poly(g, [[ox - 12, gy], [ox - 2, gy - H * 0.1], [ox + 6, gy]]); g.fill(); g.fillStyle = alpha('#3b2e45', 0.7); poly(g, [[ox + 3, gy], [ox + 3, gy - H * 0.06], [ox + 12, gy]]); g.fill();
        g.strokeStyle = PAL.gold; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox, gy - H * 0.14); g.lineTo(ox, gy - H * 0.19); g.stroke(); g.fillStyle = PAL.gold; poly(g, [[ox, gy - H * 0.19], [ox + 9, gy - H * 0.17], [ox, gy - H * 0.15]]); g.fill();
      }
    }
    for (let i = 0; i < 3; i++) { const cx = x + wrap(i + 5, W * 0.45, dist * 0.7, W, 30); g.fillStyle = harm('#6f9a6b'); g.beginPath(); g.roundRect(cx - 2.4, gy - 12, 4.8, 12, 2.4); g.roundRect(cx - 8, gy - 9, 3.6, 5, 1.8); g.roundRect(cx + 4.4, gy - 11, 3.6, 5, 1.8); g.fill(); }
  } else if (biome === 'cavern') {
    // a rock ceiling with dripping stalactites, glowing crystal clusters, luminous mushrooms
    const cg = g.createLinearGradient(0, y, 0, y + H * 0.24); cg.addColorStop(0, harm('#2c2440')); cg.addColorStop(1, harm('#473b56')); g.fillStyle = cg; g.fillRect(x - 40, y - 40, W + 80, H * 0.14 + 40);
    for (let i = 0; i < 9; i++) { const cx = x + (i / 8) * W + Math.sin(i * 2.3) * 8, len = H * (0.07 + (i % 3) * 0.04); g.fillStyle = harm(i % 2 ? '#52456a' : '#473b56'); poly(g, [[cx - 12, y + H * 0.12], [cx, y + H * 0.12 + len], [cx + 12, y + H * 0.12]]); g.fill(); g.fillStyle = alpha('#9be7e5', 0.5); const u = (at * 0.3 + i * 0.37) % 1; g.beginPath(); g.arc(cx, y + H * 0.12 + len + u * 24, 1.3, 0, TAU); g.fill(); }
    for (let i = 0; i < 5; i++) {
      const gx = x + wrap(i, W * 0.26, dist * 0.5, W, 40), ch = H * (0.13 + (i % 3) * 0.04), c = harm(i % 2 ? '#8be8e5' : '#bea3e8');
      gShadow(gx, 14);
      drawGlow(g, gx, gy - ch * 0.5, ch * 1.3, c, 0.38 + 0.12 * Math.sin(at * 1.5 + i));
      for (const [dx, k, w2] of [[0, 1, 6], [-7, 0.62, 4.5], [7, 0.72, 5]]) { const hh = ch * k; const gr = g.createLinearGradient(gx + dx - w2, gy, gx + dx + w2, gy); gr.addColorStop(0, shade(c, 0.2)); gr.addColorStop(0.5, tint(c, 0.25)); gr.addColorStop(1, shade(c, 0.1)); g.fillStyle = gr; poly(g, [[gx + dx - w2, gy], [gx + dx - w2 * 0.5, gy - hh * 0.8], [gx + dx, gy - hh], [gx + dx + w2 * 0.5, gy - hh * 0.8], [gx + dx + w2, gy]]); g.fill(); g.fillStyle = alpha('#fff', 0.4); poly(g, [[gx + dx - w2 * 0.6, gy - 2], [gx + dx - w2 * 0.3, gy - hh * 0.75], [gx + dx - w2 * 0.1, gy - hh * 0.9], [gx + dx, gy - 2]]); g.fill(); }
    }
    for (let i = 0; i < 4; i++) { const mx = x + wrap(i + 3, W * 0.31, dist * 0.8, W, 30), pu = 0.6 + 0.4 * Math.sin(at * 2 + i); drawGlow(g, mx, gy - 6, 14, '#f2a5e0', 0.4 * pu); g.fillStyle = harm('#e9d8ee'); g.fillRect(mx - 1, gy - 6, 2, 6); g.fillStyle = harm('#e07ec8'); g.beginPath(); g.ellipse(mx, gy - 6, 6, 4, 0, Math.PI, 0); g.fill(); g.fillStyle = alpha('#fff', 0.7); g.fillRect(mx - 2, gy - 8, 1.2, 1); }
  } else if (biome === 'forbidden') {
    // obsidian spires edged in ember light, torii-like arches, lanterns strung on cord, drifting mist
    for (let i = 0; i < 4; i++) { const sx = x + wrap(i, W * 0.3, dist * 0.4, W, 50), sh = H * (0.2 + (i % 3) * 0.07); gShadow(sx + 1, 14); g.fillStyle = harm('#2f2234'); poly(g, [[sx - 10, gy], [sx - 3, gy - sh], [sx + 2, gy - sh * 1.08], [sx + 9, gy - sh * 0.4], [sx + 12, gy]]); g.fill(); g.strokeStyle = alpha('#f2957b', 0.6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx - 3, gy - sh); g.lineTo(sx + 2, gy - sh * 1.08); g.lineTo(sx + 9, gy - sh * 0.4); g.stroke(); g.fillStyle = alpha('#f2957b', 0.2); poly(g, [[sx + 2, gy - sh * 1.08], [sx + 9, gy - sh * 0.4], [sx + 12, gy], [sx + 4, gy]]); g.fill(); }
    for (let i = 0; i < 2; i++) { const ax = x + wrap(i + 7, W * 0.55, dist * 0.52, W, 70), ah = H * 0.26; gShadow(ax, 28); g.fillStyle = harm('#3a2840'); g.fillRect(ax - 22, gy - ah, 6, ah); g.fillRect(ax + 16, gy - ah, 6, ah); g.fillRect(ax - 28, gy - ah - 5, 56, 6); g.fillRect(ax - 22, gy - ah + 8, 44, 4); g.strokeStyle = alpha('#f2957b', 0.55); g.lineWidth = 1; g.strokeRect(ax - 28, gy - ah - 5, 56, 6); }
    g.strokeStyle = alpha('#5a3c4c', 0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(x, gy - H * 0.3); g.quadraticCurveTo(x + W / 2, gy - H * 0.2, x + W, gy - H * 0.32); g.stroke();
    for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, lx = x + u * W, ly = gy - H * (0.3 - 0.1 * Math.sin(u * Math.PI)) + Math.sin(at * 1.4 + i) * 3; drawGlow(g, lx, ly, 16, '#f2957b', 0.45 + 0.15 * Math.sin(at * 2 + i)); g.fillStyle = harm('#f6b384'); g.beginPath(); g.roundRect(lx - 3, ly - 4, 6, 8, 2); g.fill(); g.strokeStyle = alpha('#3b2e45', 0.7); g.lineWidth = 0.8; g.stroke(); }
    mist(g, x, W, gy - 6, H * 0.08, harm('#d98a8a'), 0.22 + 0.06 * Math.sin(at * 0.5));
  } else if (biome === 'ruins') {
    for (let i = 0; i < 3; i++) {
      const rx = x + wrap(i, W * 0.36, dist * 0.52, W, 60), ch = H * (0.2 + (i % 2) * 0.05);
      g.fillStyle = 'rgba(59,46,69,0.14)'; ell(g, rx + 12, gy, 26, 3); g.fill();
      const cg = g.createLinearGradient(rx, 0, rx + 8, 0); cg.addColorStop(0, harm('#d9d0c6')); cg.addColorStop(1, harm('#b0a69c')); g.fillStyle = cg;
      g.fillRect(rx, gy - ch, 8, ch); g.fillRect(rx + 22, gy - ch * 0.66, 8, ch * 0.66); g.fillRect(rx - 3, gy - ch - 4, 14, 5);
      if (i % 2 === 0) { g.beginPath(); g.moveTo(rx + 8, gy - ch + 2); g.quadraticCurveTo(rx + 16, gy - ch - 12, rx + 24, gy - ch * 0.66 - 2); g.lineTo(rx + 24, gy - ch * 0.66 + 6); g.quadraticCurveTo(rx + 16, gy - ch - 4, rx + 8, gy - ch + 10); g.closePath(); g.fill(); }
      g.strokeStyle = alpha('#8a8078', 0.5); g.lineWidth = 1; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(rx, gy - ch * k / 5); g.lineTo(rx + 8, gy - ch * k / 5 + 1); g.stroke(); }
      g.strokeStyle = harm('#6f9a5c'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(rx + 2, gy - ch); for (let k = 1; k <= 6; k++) g.lineTo(rx + 3 + Math.sin(k * 1.5) * 2.6, gy - ch + k * ch / 7); g.stroke();
      g.fillStyle = harm('#7fb06c'); for (let k = 0; k < 4; k++) { ell(g, rx + 4 + Math.sin(k * 2) * 3, gy - ch + k * ch * 0.2, 2.6, 1.5, 0.6); g.fill(); }
      g.fillStyle = harm('#cfc5ba'); g.beginPath(); g.roundRect(rx + 34, gy - 7, 12, 7, 1.5); g.fill(); g.fillStyle = PAL.rose; g.beginPath(); g.arc(rx + 37, gy - 8, 1.5, 0, TAU); g.arc(rx + 43, gy - 8.5, 1.5, 0, TAU); g.fill();
    }
  } else if (biome === 'peaks') {
    // pines, a tea-inn with a lit window, a skybridge strung with prayer flags, cloud banks below
    mist(g, x, W, gy - H * 0.04, H * 0.07, '#ffffff', 0.4);
    for (let i = 0; i < 6; i++) { const px = x + wrap(i, W * 0.22, dist * 0.5, W, 40), ph = H * (0.16 + (i % 3) * 0.05); gShadow(px, 10); for (let k = 0; k < 3; k++) { const gr = g.createLinearGradient(px - 9, 0, px + 9, 0); gr.addColorStop(0, harm('#4f7a64')); gr.addColorStop(1, harm('#2f5a4c')); g.fillStyle = gr; poly(g, [[px - 9 + k * 1.8, gy - ph * (0.3 + k * 0.22)], [px, gy - ph * (0.62 + k * 0.22) - 2], [px + 9 - k * 1.8, gy - ph * (0.3 + k * 0.22)]]); g.fill(); } g.fillStyle = harm('#6e5547'); g.fillRect(px - 1.2, gy - ph * 0.3, 2.4, ph * 0.3); g.fillStyle = alpha('#fff', 0.9); poly(g, [[px - 3, gy - ph * 1.12], [px, gy - ph * 1.3], [px + 3, gy - ph * 1.12]]); g.fill(); }
    const ix = x + wrap(8, W * 0.5, dist * 0.45, W, 70), hh = H * 0.15;
    gShadow(ix + 2, 22);
    g.fillStyle = harm('#e9dcc6'); g.fillRect(ix - 16, gy - hh, 32, hh); g.fillStyle = harm('#b45a4c'); poly(g, [[ix - 22, gy - hh + 2], [ix, gy - hh * 1.6], [ix + 22, gy - hh + 2]]); g.fill(); g.fillStyle = alpha('#fff', 0.9); poly(g, [[ix - 22, gy - hh + 2], [ix, gy - hh * 1.6], [ix + 22, gy - hh + 2], [ix + 18, gy - hh - 3], [ix, gy - hh * 1.48], [ix - 18, gy - hh - 3]]); g.fill();
    g.fillStyle = '#ffd98a'; g.fillRect(ix - 9, gy - hh * 0.72, 8, 9); drawGlow(g, ix - 5, gy - hh * 0.55, 18, '#ffd98a', 0.45 + night * 0.3); g.fillStyle = harm('#7a5744'); g.fillRect(ix + 3, gy - hh * 0.58, 8, hh * 0.58);
    const bx0 = x, bx1 = x + W, by = gy - H * 0.32;
    g.strokeStyle = alpha('#6e5547', 0.85); g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx0, by); g.quadraticCurveTo((bx0 + bx1) / 2, by + 12, bx1, by - 2); g.stroke();
    const fl = [PAL.coral, PAL.gold, PAL.sky, PAL.rose, PAL.sage];
    for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12, fx = lerp2(bx0, bx1, u), fy = by + Math.sin(u * Math.PI) * 11 - u * 2 + 1; g.fillStyle = fl[i % 5]; poly(g, [[fx - 3, fy], [fx + 3, fy], [fx + 3 + Math.sin(at * 3 + i) * 1.4, fy + 7], [fx - 3 + Math.sin(at * 3 + i) * 1.4, fy + 7]]); g.fill(); }
  } else if (biome === 'ocean') { /* handled in the caller: islands, lighthouse, gulls, water */ }
}
const lerp2 = (a, b, u) => a + (b - a) * u;

// roadside life in the foreground: tufts and blooms that take the colours of the flower species chosen in the Atelier
export function drawRoadside(g, x, W, gy, H, dist, t, flower, biome, s) {
  if (biome === 'ocean' || biome === 'cavern') return;
  const at = atm.t;
  const cols = { default: [PAL.rose, PAL.cream, PAL.mustard], lavender: ['#aa92ce', '#c9b8e8'], tulip: [PAL.coral, PAL.mustard], poppy: ['#d9665c'], bluebell: ['#8bb8e0', '#a9c9ee'], sunflower: ['#ebb84c'], rose: ['#d97488', '#e8a0b0'], lotus: ['#f0aec0'], cosmos: ['#f2a6c4', '#fbd0e0'], iris: ['#8a7cd4'], marigold: ['#f0a23a', '#e8892c'], moonbloom: ['#dfe9ff', '#f6f0ff'] }[flower] || [PAL.rose, PAL.cream];
  const desert = biome === 'desert', grass = harm(desert ? '#b79a62' : biome === 'forbidden' ? '#6a4a5c' : '#6f9a5c');
  for (let i = 0; i < 16; i++) {
    const px = x + wrap(i, W * 0.11, dist * 1.0, W, 20), py = gy + 5 + (i % 4) * 4;
    g.strokeStyle = alpha(grass, 0.8); g.lineWidth = 1.2;
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(px + k * 1.6, py); g.quadraticCurveTo(px + k * 2.4 + Math.sin(at * 1.6 + i + k) * 1.2, py - 5, px + k * 3.4, py - 8 - (k === 0 ? 2 : 0)); g.stroke(); }
    if (!desert && i % 2 === 0) { const c = cols[i % cols.length]; g.fillStyle = c; g.beginPath(); g.arc(px + 1, py - 9.5, 1.9, 0, TAU); g.fill(); if (flower === 'moonbloom') drawGlow(g, px + 1, py - 9.5, 7, '#cfe0ff', 0.4); }
  }
}
