import { cam, Pc, inView } from './cam.js';
import { AX, AZ, BX, BZ, concertCourt } from './perspective.js';
import { PAL, alpha, mixHex, mulberry, shade, tint, TAU } from './util.js';
import { siteAt, projDef, projSpot, roadZ } from './world.js';
import { equipped } from './cosmetics.js';
import { blit, blitTree, canopySprite, trunkSprite, bushSprite, propSprite, flowerSprite, houseSprite, paintHouseWindows } from './art.js';

const left = -42, right = 145, near = -58, far = 73, unit = 17;
let canvas, key;
export function invalidatePerspectiveLand() { key = undefined; }
const lakes = [[2, 12, 8.6, 5, 942], [13.7, 23, 11.4, 4.5, 315], [53, -13.7, 5.8, 3.8, 333],
  [83, 16.5, 10.4, 4, 406], [96, -14.5, 7, 4.2, 301]];

// Secondary spaces reach across the kingdom road. Paths and edges here are
// in the same ground coordinates as the farm, ore loop and player placements.
const walks = [
  [[4, -0.9], [7, -2.6], [9, -5.9], [8, -8.4], [10, -10.6], [15, -11.7], [19, -10.4], [22, -8.3], [22.8, -4.2], [21.4, -1]],
  [[10, -10.6], [10.7, -13.8], [12.4, -16.8], [18.6, -16.6], [21.6, -14.8], [21.3, -12], [19, -10.4]],
  [[10.5, 0], [11.8, 2.2], [10.3, 6.6], [12.6, 9.4], [18.2, 10.1], [21.8, 8.8], [24.7, 8.4], [28, 10.5], [33, 11.7], [38.5, 9.4], [41, 6.7]],
  [[17.2, 9.9], [17.7, 13.7], [19.3, 17.3], [24.8, 18.2], [29, 17.6], [32.5, 14.6], [33, 11.7]],
  [[32, -0.6], [35, -2.3], [34.4, -6.8], [36.5, -11.9], [41, -13.4], [45.7, -10.9], [47, -6.1], [47.4, -1.2]],
  [[49, 1.1], [52.8, 5.5], [57.4, 9.1], [64, 8.7], [69, 5.1], [72, 0.8]],
  [[72, -0.8], [75.5, -4.1], [80, -7.9], [88, -9.8], [94, -7.3], [97.4, -3]],
  [[79, 0.6], [83.7, 6.1], [88.7, 9], [93, 8.2], [96.8, 3.1], [96, 0]],
];
const terraces = [
  [14, -12.6, 3.1, 1.2], [19.2, -12.4, 2.4, 1.45],
  [12.5, 10.6, 3.6, 1.6], [24.7, 10.4, 3.9, 1.75], [32.9, 12.1, 3.4, 1.7],
  [23.4, 19.5, 3.4, 1.5], [37.6, -13.5, 3.1, 1.6], [44.6, -12.3, 2.6, 1.5],
  [61.8, 10.1, 3.5, 1.6], [85.8, -9.2, 3.1, 1.5], [93.1, 6.8, 3.2, 2],
];
const cottages = [
  { x: 12, z: 11.8, style: 'cottage', roof: 'roofMoss', wall: 'wall2' },
  { x: 23.5, z: 12.1, style: 'tall', roof: 'roofBlue', wall: 'plaster' },
  { x: 28.2, z: 14.2, style: 'cottage', roof: 'roofRed', wall: 'wall1' },
  { x: 22.6, z: 20.3, style: 'thatch', roof: 'roofSand', wall: 'wall2' },
  { x: 15.7, z: -13.9, style: 'thatch', roof: 'roofSand', wall: 'wall4' },
  { x: 41.8, z: -14, style: 'cottage', roof: 'roofPlum', wall: 'wall1' },
];

const beds = [
  { x: 8.55, z: -13.65, w: 2.54, d: 3.4, kind: 'flowers' },
  { x: 14.6, z: -17.3, w: 4.35, d: 2.68, kind: 'pumpkins' },
  { x: 20.5, z: -16.15, w: 3.22, d: 2.51, kind: 'flowers' },
  { x: 20.8, z: -13.9, w: 2.3, d: 1.48, kind: 'herbs' },
  { x: 13.55, z: 7.85, w: 2.52, d: 1.37, kind: 'flowers' },
  { x: 15.4, z: 12.0, w: 2.58, d: 1.18, kind: 'herbs' },
  { x: 22.8, z: 16.7, w: 3.44, d: 1.6, kind: 'flowers' },
  { x: 28.6, z: 12.3, w: 2.14, d: 1.69, kind: 'herbs' },
  { x: 30.1, z: -17.2, w: 4.17, d: 2.4, kind: 'herbs' },
  { x: 39.3, z: -15.8, w: 4.12, d: 1.94, kind: 'flowers' },
  { x: 46.5, z: -14.9, w: 3.6, d: 2.06, kind: 'pumpkins' },
];

function paintBed(g, bed, r) {
  const { x, z, w, d, kind } = bed, lx = x - w / 2, near = -z - d / 2;
  const color = [PAL.rose, PAL.gold, PAL.lavender, PAL.cream, PAL.peach];
  g.beginPath(); g.roundRect(lx - 0.13, near - 0.13, w + 0.26, d + 0.26, 0.22);
  g.fillStyle = shade(PAL.stone2, 0.13); g.fill();
  g.strokeStyle = tint(PAL.stone, 0.27); g.lineWidth = 0.14; g.stroke();
  g.beginPath(); g.roundRect(lx, near, w, d, 0.15);
  g.fillStyle = mixHex(PAL.dirt, PAL.moss, 0.24); g.fill();
  const rows = kind === 'pumpkins' ? 3 : 5;
  for (let row = 0; row < rows; row++) {
    const yy = near + (row + 0.5) * d / rows;
    g.fillStyle = alpha(PAL.woodDark, 0.16);
    g.fillRect(lx + 0.11, yy - 0.06, w - 0.23, 0.14);
    for (let xx = lx + 0.22; xx < lx + w - 0.15; xx += kind === 'pumpkins' ? 0.58 : 0.23 + r() * 0.098) {
      const y = yy + (r() - 0.5) * 0.16, green = row % 2 ? PAL.moss : PAL.sage;
      for (const dir of [-1, 1]) {
        g.fillStyle = dir < 0 ? shade(green, 0.18) : tint(green, 0.19);
        g.beginPath(); g.ellipse(xx + dir * 0.09, y, 0.132, 0.058, dir * 0.6, 0, TAU); g.fill();
      }
      if (kind === 'herbs') continue;
      const size = kind === 'pumpkins' ? 0.14 + r() * 0.075 : 0.067 + r() * 0.034;
      g.fillStyle = kind === 'pumpkins' ? PAL.ember : color[(row + Math.floor(r() * 2)) % color.length];
      g.beginPath(); g.ellipse(xx, y - 0.046, size, size * 0.77, 0, 0, TAU); g.fill();
      g.fillStyle = alpha(PAL.cream, 0.75);
      g.beginPath(); g.ellipse(xx - size * 0.18, y - 0.075, size * 0.36, size * 0.26, 0, 0, TAU); g.fill();
    }
  }
}

function pond(ctx, x, z, rx, rz, seed, water) {
  const rng = mulberry(seed), phase = rng() * TAU;
  const contour = Array.from({ length: 32 }, (_, i) => {
    const t = i * TAU / 32, r = 0.92 + 0.12 * Math.sin(t * 2 + phase) + 0.085 * Math.cos(t * 3) + 0.05 * Math.sin(t * 5);
    return [Math.cos(t) * r, Math.sin(t) * r];
  });
  for (const [scale, color] of [[1.10, mixHex(PAL.grass3, PAL.grass, 0.5)], [1.028, tint(PAL.stone, 0.17)], [1, tint(water, 0.13)], [0.91, water]]) {
    const points = contour.map(([a, b]) => [x + a * rx * scale, -z - b * rz * scale]);
    ctx.beginPath();
    ctx.moveTo((points[0][0] + points.at(-1)[0]) / 2, (points[0][1] + points.at(-1)[1]) / 2);
    points.forEach(([bx, by], i) => {
      const [dx, dy] = points[(i + 1) % points.length];
      ctx.quadraticCurveTo(bx, by, (bx + dx) / 2, (by + dy) / 2);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save(); ctx.clip();
  for (let i = 0; i < rx * rz * 2; i++) {
    const wx = x + (rng() - 0.5) * 2 * rx, wz = z + (rng() - 0.5) * 2 * rz;
    ctx.fillStyle = alpha(i % 2 ? PAL.cream : PAL.teal, 0.21);
    ctx.fillRect(wx, -wz, 0.26 + rng() * 0.7, 0.04 + rng() * 0.06);
  }
  ctx.restore();
}

export function buildPerspectiveLand(stamp, province, secondary, road) {
  if (stamp === key) return;
  key = stamp;
  canvas ||= document.createElement('canvas');
  canvas.width = (right - left) * unit;
  canvas.height = (far - near) * unit;
  const g = canvas.getContext('2d');
  g.setTransform(unit, 0, 0, unit, -left * unit, far * unit);
  const shape = (ctx, points) => {
    ctx.beginPath();
    for (const [i, [x, z]] of points.entries()) i ? ctx.lineTo(x, -z) : ctx.moveTo(x, -z);
    ctx.closePath();
  };
  const r = mulberry(381);
  const meadow = mixHex(PAL.grass, PAL.grassLight, 0.27), woods = mixHex(PAL.grass3, PAL.sage, 0.35);
  const trail = mixHex(PAL.road, PAL.wheat, 0.22), verge = mixHex(PAL.grass3, PAL.dirt, 0.32);
  const land = g.createLinearGradient(-18, -34, 92, 39);
  land.addColorStop(0, woods); land.addColorStop(0.39, meadow);
  land.addColorStop(0.64, PAL.grass); land.addColorStop(1, mixHex(PAL.grass3, woods, 0.42));
  g.fillStyle = land; g.fillRect(left, -far, right - left, far - near);
  // Large, linked contours on the shoulders resolve the kingdom in Overview.
  for (let i = 0; i < 125; i++) {
    const x = left + r() * (right - left), z = near + r() * (far - near);
    g.fillStyle = alpha(i % 3 ? woods : PAL.grassLight, 0.07 + r() * 0.1);
    g.beginPath(); g.ellipse(x, -z, 2 + r() * 9, 1.2 + r() * 4, r() * 0.8, 0, TAU); g.fill();
  }
  const water = mixHex(PAL.water, PAL.waterDeep, 0.35);
  if (province === 'vale') {
    // Two long folds frame the settlement at Overview scale. Keep them well
    // behind the far lanes and let the lake banks cut into their contours.
    for (const [edge, color, offset] of [
      [31.5, mixHex(woods, PAL.grass3, 0.42), -0.75],
      [30, mixHex(woods, PAL.grassLight, 0.17), 0],
      [26, mixHex(woods, PAL.grass, 0.6), 1.4],
    ]) {
      const ridge = Array.from({ length: 70 }, (_, i) => {
        const x = -18 + i * 1.9;
        const z = edge + 2.6 * Math.sin(x * 0.09 + offset) + 1.25 * Math.sin(x * 0.23);
        return [x, z];
      });
      shape(g, [...ridge, [ridge.at(-1)[0], edge + 10], [ridge[0][0], edge + 10]]);
      g.fillStyle = alpha(color, 0.40);
      g.fill();
    }
    for (const lake of lakes) pond(g, ...lake, water);
  } else {
    // Keep each province's own shore, sand or snow colour in the expanded scenery.
    const bankColor = province === 'coast' ? water : mixHex(PAL.groundFar, PAL.grassLight, 0.48);
    const coast = Array.from({ length: 100 }, (_, i) => {
      const x = left + i * 2;
      return [x, 8 + Math.sin(x * 0.19) * 0.9 + Math.cos(x * 0.1)];
    });
    for (const [inset, color] of [[-0.5, PAL.stone], [0.35, bankColor]]) {
      const points = coast.map(([x, z]) => [x, z + inset]);
      shape(g, [...points, [points.at(-1)[0], far], [left, far]]);
      g.fillStyle = color; g.fill();
    }
  }
  for (let i = 0; i < 6500; i++) {
    const x = -23 + r() * 145, z = -35 + r() * 74;
    if (province !== 'vale' && z > 8) continue;
    g.fillStyle = alpha(i % 3 ? woods : PAL.cream, 0.16 + r() * 0.13);
    g.beginPath(); g.ellipse(x, -z, 0.04 + r() * 0.18, 0.026 + r() * 0.077, r(), 0, TAU); g.fill();
  }
  const path = (points, width, color = trail) => {
    for (const [line, fill] of [[width + 0.2, verge], [width, color]]) {
      g.beginPath(); g.lineWidth = line; g.lineJoin = 'round'; g.lineCap = 'round';
      points.forEach(([x, z], i) => i ? g.lineTo(x, -z) : g.moveTo(x, -z));
      g.strokeStyle = fill; g.stroke();
    }
  };
  for (const [a, b] of [[3, 24], [35, 70], [81, 98]]) {
    const points = [];
    for (let x = a; x <= b; x += 1.1) points.push([x, -8.9 + Math.sin(x * 0.21) * 0.75 + Math.cos(x * 0.08) * 0.6]);
    path(points, 0.85);
  }
  const { x: cx, z: cz } = concertCourt;
  path([[22, -8.3], [24.7, -9.5], [26.4, -10.7], [cx, cz], [32.5, -10.2], [34.4, -6.8]], 1.05);
  const apron = [[cx - 4.6, cz + 1.9], [cx + 4.75, cz + 1.45], [cx + 5.3, cz - 0.65],
    [cx + 2.9, cz - 3.2], [cx - 2.88, cz - 3.45], [cx - 4.92, cz - 1.5]];
  shape(g, apron);
  g.fillStyle = mixHex(trail, PAL.stone, 0.35); g.fill();
  g.lineWidth = 0.12; g.strokeStyle = verge; g.stroke();
  g.save(); g.clip(); cobbles(g, cx - 5, cx + 5.35, cz - 3.5, cz + 2, r); g.restore();
  for (const [i, walk] of walks.entries()) {
    if (province !== 'vale' && walk.some(([, z]) => z > 7)) continue;
    path(walk, i === 0 || i === 1 ? 1.16 : 0.92);
  }
  for (const bed of beds) if (province === 'vale' || bed.z < 7) paintBed(g, bed, r);
  for (const [x, z, w, d] of terraces) {
    if (province !== 'vale' && z > 7) continue;
    shape(g, [[x - w, z - d * 0.65], [x - w * 0.6, z - d], [x + w * 0.82, z - d], [x + w, z - 0.1], [x + w * 0.69, z + d], [x - w * 0.82, z + d]]);
    g.fillStyle = mixHex(trail, PAL.stone, 0.35); g.fill();
    g.strokeStyle = verge; g.lineWidth = 0.1; g.stroke();
    g.save(); g.clip();
    cobbles(g, x - w, x + w, z - d, z + d, r);
    g.restore();
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  const paint = (x, z) => [(x - left) * unit, (far - z) * unit];
  secondary(g, paint, unit);
  g.restore();
  path([[19, roadZ(19)], [21, -1.2], [23.4, -1.5], [26, -1.15], [28, roadZ(28)]], 1.3);
  const wells = [siteAt('well'), siteAt('forge'), projSpot(projDef('market'))];
  for (const [i, p] of wells.entries()) {
    const { x, z } = p, w = i === 2 ? 3.65 : 2.05, depth = i === 2 ? 2.3 : 1.15;
    const cz = z - depth * 0.5;
    g.beginPath(); g.ellipse(x, -cz, w, depth, i === 2 ? -0.16 : 0.16, 0, TAU);
    g.fillStyle = mixHex(trail, PAL.stone, 0.42); g.fill();
    g.strokeStyle = verge; g.lineWidth = 0.13; g.stroke();
    g.save(); g.clip(); cobbles(g, x - w, x + w, cz - depth, cz + depth, r); g.restore();
    path([[x + w * 0.7, cz], [x + w, (cz + roadZ(x + w)) / 2], [x + w + 0.2, roadZ(x + w + 0.2)]], 0.72);
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  road(g, { P: paint, k: unit, ks: unit, kz: unit, depthF: 1, isTop: false });
  g.restore();
  // Blend the cached map into the surrounding landscape on extreme aspect ratios.
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (const [x1, y1, x2, y2, x, y, w, h] of [
    [left, 0, left + 14, 0, left, -far, 14, far - near],
    [right, 0, right - 14, 0, right - 14, -far, 14, far - near],
    [0, -far, 0, -far + 14, left, -far, right - left, 14],
    [0, -near, 0, -near - 14, left, -near - 14, right - left, 14],
  ]) {
    const edge = g.createLinearGradient(x1, y1, x2, y2);
    edge.addColorStop(0, alpha(PAL.grass3, 1)); edge.addColorStop(1, alpha(PAL.grass3, 0));
    g.fillStyle = edge; g.fillRect(x, y, w, h);
  }
  g.restore();
}

function cobbles(g, a, b, c, d, r) {
  for (let z = c; z < d; z += 0.32) {
    for (let x = a + r() * 0.5; x < b; x += 0.49 + r() * 0.15) {
      g.fillStyle = alpha(r() < 0.43 ? PAL.cream : PAL.stone2, 0.22 + r() * 0.26);
      g.beginPath(); g.roundRect(x, -z, 0.36 + r() * 0.18, 0.23 + r() * 0.05, 0.07); g.fill();
    }
  }
}

export function paintPerspectiveLand(ctx) {
  const [x, y] = Pc(left, far);
  const scale = cam.ks / unit;
  ctx.fillStyle = PAL.grass3; ctx.fillRect(0, 0, cam.W, cam.H);
  ctx.save();
  ctx.transform(AX * scale, BX * scale, -AZ * scale, -BZ * scale, x, y);
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
}

const scenery = (() => {
  const r = mulberry(790);
  const groups = [[-6, -10, 5, 5], [5, -10, 1.8, 2.5], [7, 19.5, 4, 3], [31, 21, 5, 3], [41, 16.5, 5, 4],
    [26.5, -21.5, 5.1, 2.5], [10, -18.5, 6, 3.4], [52, 13, 5, 5], [70, 12.5, 6, 5],
    [60, -17.8, 7, 5], [75, -13, 4, 3], [91, -19, 10, 4], [98, 10.8, 5, 4], [103, -3, 4, 7],
    [36, 28.6, 5, 3.1], [48, 25.7, 6, 4.3], [62, 26.5, 7, 4.5], [73, 25.9, 5, 3.6], [83, 28.8, 7, 3.1]];
  return groups.flatMap(([x, z, rx, rz], cluster) => Array.from({ length: 10 }, (_, i) => {
    const a = r() * TAU, radius = 0.23 + r() * 0.77;
    return { x: x + rx * radius * Math.cos(a), z: z + rz * radius * Math.sin(a),
      type: cluster > 7 ? (i % 3 ? 'pine' : 'oak') : ['oak', 'birch', 'blossom', 'willow'][cluster % 4],
      size: 0.47 + r() * 0.5, tree: i < 6, seed: cluster * 11 + i };
  }));
})();

export function collectPerspectiveLand({ add, solid, light }, province, night) {
  for (const item of scenery) {
    const { x, z, type, size, seed, tree } = item;
    if (!inView(x, z, 4, 2) || (province !== 'vale' && z > 7)) continue;
    if (province === 'vale' && lakes.some(([lx, lz, rx, rz]) => ((x - lx) / rx) ** 2 + ((z - lz) / rz) ** 2 < 0.80)) continue;
    add(x, z, (ctx) => {
      const [sx, sy] = Pc(x, z);
      if (!tree) { blit(ctx, bushSprite(seed, 'sage'), sx, sy, size); return; }
      const kind = equipped('tree') === 'default' || type === 'pine' ? type : type === 'blossom' ? 'blossom' : equipped('tree') === 'sakura' ? 'blossom' : equipped('tree');
      const trunk = trunkSprite(kind, size, seed);
      ctx.fillStyle = alpha(PAL.ink, 0.14); ctx.beginPath();
      ctx.ellipse(sx + cam.ks * 0.24, sy + cam.ks * 0.08, cam.ks * size, cam.ks * size * 0.62, 0.25, 0, TAU); ctx.fill();
      blitTree(ctx, trunk, canopySprite(kind, size, seed), sx, sy);
    }, 0, tree ? solid(item, x, z, 2.3, 5.6) : null);
  }
  for (const [i, house] of cottages.entries()) {
    const { x, z } = house;
    if ((province !== 'vale' && z > 7) || !inView(x, z, 4, 4)) continue;
    add(x, z, ctx => {
      const [sx, sy] = Pc(x, z), s = houseSprite({ ...house, seed: i + 200, lvl: 1 });
      blit(ctx, s, sx, sy);
      const paintedWindows = paintHouseWindows(ctx, s, sx, sy, 1, night, i + 200, light);
      if (night > 0.2 && !paintedWindows) for (const [lx, ly] of s.meta.lights) light(sx + lx * cam.ks, sy + ly * cam.ks, cam.ks, PAL.emberHot, night * 0.49);
    }, 0, solid(house, x, z, 4.1, 5.6));
  }
  for (const [i, [x, z, w, d]] of terraces.entries()) {
    if (!inView(x, z) || (province !== 'vale' && z > 7)) continue;
    for (const [j, [dx, dz, type]] of [[-w * 0.78, 0, 'lamp'], [w * 0.73, d * 0.55, 'crates'], [-w * 0.58, -d, 'flowers'], [w * 0.43, -d, 'flowers']].entries()) {
      const wx = x + dx, wz = z + dz;
      add(wx, wz, ctx => {
        const [sx, sy] = Pc(wx, wz);
        const prop = type === 'flowers' ? flowerSprite(200 + i * 11 + j) : propSprite(type);
        blit(ctx, prop, sx, sy, 0.77);
        if (type === 'lamp' && night > 0.2) light(sx, sy - cam.ks * 1.1, cam.ks * 1.45, PAL.emberHot, night * 0.55);
      });
    }
  }
}
