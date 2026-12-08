// LANTERN VALE — the blueprint of the fullscreen kingdom.
//
// One authored plan, in the game's own ground coordinates (x along the kingdom road toward the Rift, z across it,
// +z away from the viewer). The docks look at a strip of this plan; fullscreen looks at all of it from above. Every
// stored placement (houses, towers, sites, projects, props) keeps its coordinates, so nothing here is saved or migrated:
// the plan is derived, deterministic scenery drawn around and between them.
//
// The plan is data first. town-land.js bakes its ground, relief and water into one cached canvas, and town-dress.js
// stands its buildings, trees, hedges, fences and props in the depth-sorted scene. The Lab's Blueprint view draws the
// same data over the scene (districts, routes, door anchors, terrace heights, layers).
//
// Reading the plan (screen: +x runs right and down, +z runs right and up):
//   far     the back ridge, orchard terraces and mountain ranges, hazy and cool
//   middle  the kingdom itself: castle court, high street, farm and forge lanes, gate, tower country, Rift approach
//   near    the front lake shore, farm fields and the hedged lanes in front of the farm row
import { mulberry } from './util.js';
import { AX, AZ, BX, BZ, LIFT, setSeaLine } from './perspective.js';

export const TOWN_VERSION = 2;
export const UNIT = 16;                       // baked pixels per world unit (the land is one cached canvas)
export const VRECT = { u0: -60, v0: -50, u1: 140, v1: 90 };   // the baked rectangle, in projected view units
export const toView = (x, z, y = 0) => [AX * x + AZ * z, BX * x + BZ * z - LIFT * y];

// a point on the main road: the road wanders with the player's chosen style, so routes that meet it follow it
export const R = (x, dz = 0) => ({ road: x, dz });
export const resolvePoint = (p, roadZ) => (Array.isArray(p) ? p : [p.road, roadZ(p.road) + (p.dz || 0)]);

// ---------------------------------------------------------------------------------------------- vantage points
// Where the camera looks for each place (ground x, z), used by the Lab's shots and the wide views.
export const VIEWS = {
  default: { x: 22, z: -0.4 },
  market: { x: 25, z: -0.9 },
  castle: { x: 5, z: 0 },
  forge: { x: 25, z: -3.6 },
  farm: { x: 16, z: -9.5 },
  gate: { x: 46.5, z: 0.5 },
  mine: { x: 44, z: 5.2 },
  towers: { x: 62, z: 0 },
  rift: { x: 94, z: 0 },
  jetty: { x: 53, z: -16.5 },
  practice: { x: 66, z: -11.8 },
  orchard: { x: 28, z: 25.5 },
  wilds: { x: 114, z: -2.5 },
};

// ---------------------------------------------------------------------------------------------- districts
// Footprints (axis-aligned in ground space) for the Blueprint view, the camera presets and the tests.
export const DISTRICTS = [
  { id: 'castle', name: 'Castle Court', kind: 'court', x0: -9, x1: 15, z0: -9, z1: 9, layer: 'middle' },
  { id: 'high-street', name: 'High Street · market and forge', kind: 'street', x0: 15, x1: 39, z0: -8.2, z1: 9, layer: 'middle' },
  { id: 'farm', name: 'Farm Quarter', kind: 'farm', x0: -2, x1: 48, z0: -22, z1: -7, layer: 'near' },
  { id: 'cottage-row', name: 'Cottage Heights', kind: 'homes', x0: 4, x1: 52, z0: 9, z1: 22, layer: 'middle' },
  { id: 'orchard', name: 'Orchard Slopes', kind: 'orchard', x0: 0, x1: 56, z0: 22, z1: 32, layer: 'far' },
  { id: 'gate', name: 'Gate and Mine Yard', kind: 'gate', x0: 39, x1: 53, z0: -8, z1: 9, layer: 'middle' },
  { id: 'towers', name: 'Tower Country', kind: 'defense', x0: 49, x1: 80, z0: -13, z1: 14, layer: 'middle' },
  { id: 'watch', name: 'Watch Ridge', kind: 'ridge', x0: 48, x1: 90, z0: 12, z1: 22, layer: 'far' },
  { id: 'rift', name: 'Rift Approach', kind: 'rift', x0: 80, x1: 106, z0: -14, z1: 12, layer: 'middle' },
  { id: 'shore', name: 'Front Shore', kind: 'water', x0: 40, x1: 104, z0: -26, z1: -9, layer: 'near' },
  { id: 'wilds', name: 'The Wilds beyond the Rift', kind: 'wilds', x0: 106, x1: 120, z0: -16, z1: 12, layer: 'far' },
];

// ---------------------------------------------------------------------------------------------- terrain heights
// Raised ground. Walls face the viewer. Heights are in world units (one villager is 1.25).
export const TERRACES = [
  { id: 'castle-gardens', h: 1.3, wall: 'stone', pts: [[-9, 8.2], [14.5, 8.2], [15.5, 15.6], [-10, 16.6]], top: 'garden' },
  { id: 'cottage-heights', h: 1.05, wall: 'stone', pts: [[15.5, 12.4], [52.6, 12.6], [53.6, 19.4], [16.2, 19.6]], top: 'lawn' },
  { id: 'orchard-slope', h: 2.5, wall: 'earth', pts: [[1, 21.6], [58, 22.2], [60, 31.2], [-1, 31.4]], top: 'orchard' },
  { id: 'watch-ridge', h: 1.7, wall: 'earth', pts: [[54, 13.8], [90, 12.2], [91.5, 21], [55, 22]], top: 'lawn' },
  { id: 'shore-bluff', h: 0.8, wall: 'earth', pts: [[65, -17.8], [84, -19], [86, -25.6], [65.4, -25]], top: 'lawn' },
];
export const STAIRS = [
  { x: 17.2, z: 12.5, dir: 1, w: 1.6 }, { x: 29.5, z: 12.5, dir: 1, w: 1.6 }, { x: 41.4, z: 12.5, dir: 1, w: 1.6 },
  { x: -6.6, z: 8.2, dir: 1, w: 1.8 }, { x: 27, z: 22, dir: 1, w: 1.5 }, { x: 56.5, z: 13.2, dir: 1, w: 1.6 }, { x: 88.2, z: 12.5, dir: 1, w: 1.6 },
];

// ---------------------------------------------------------------------------------------------- water
export const LAKES = [
  { id: 'front-lake', x: 54, z: -21.6, rx: 7.6, rz: 3.6, seed: 333 },
  { id: 'rift-lake', x: 100, z: -15.8, rx: 7.4, rz: 4.4, seed: 301 },
  { id: 'hill-lake', x: 13.7, z: 36, rx: 11, rz: 4.6, seed: 315 },
  { id: 'ridge-tarn', x: 84, z: 27, rx: 9, rz: 4, seed: 406 },
  { id: 'wild-pond', x: 121, z: 9.5, rx: 4.8, rz: 2.7, seed: 511 },
];
// The painter and placement checks share the same shoreline.
export function blobOutline(cx, cz, rx, rz, seed, rot = 0, n = 22, wob = 0.1) {
  const r = mulberry(seed), ph = r() * Math.PI * 2, pts = [], c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const k = 1 + wob * Math.sin(a * 2 + ph) + wob * 0.6 * Math.cos(a * 3 + ph * 1.7) + (r() - 0.5) * wob * 0.5;
    const lx = Math.cos(a) * rx * k, lz = Math.sin(a) * rz * k;
    pts.push([cx + lx * c - lz * s, cz + lx * s + lz * c]);
  }
  return pts;
}
const lakeCurves = new Map(LAKES.map(lake => [lake, blobOutline(lake.x, lake.z, lake.rx, lake.rz, lake.seed, 0.12, 30, 0.12)]));
export const lakeOutline = lake => lakeCurves.get(lake);

// A pier starts at ground level, then its boards settle at deck height. The life painter uses this anchor too.
const farmLanding = [24, -29.2], fisherLanding = [50.7, -15.6];
export const PIERS = [
  { id: 'farm-pier', a: farmLanding, b: [24.7, -39.6], w: 1.5, h: 0.52, lamp: true },
  { id: 'fisher-jetty', a: fisherLanding, b: [55.6, -20.45], w: 1.24, h: 0.52, lamp: false },
];
export function pierPoint(pier, along, across = 0) {
  const [ax, az] = pier.a, dx = pier.b[0] - ax, dz = pier.b[1] - az;
  const len = Math.hypot(dx, dz);
  return {
    x: ax + along * dx - dz / len * across,
    z: az + along * dz + dx / len * across,
    y: pier.h * Math.min(1, along * len / 1.15),
  };
}
// brooks: from a spring down to a lake or the shore; the road and lanes cross them on bridges
export const STREAMS = [
    { id: 'ruin-brook', w: 1.1, pts: [[74, 40], [75, 30], [76.5, 20], [77.4, 11], [77.2, 3], [78, -4.5], [79.4, -11], [86, -15.5], [93.2, -15.6]] },
];
export const BRIDGES = [
  { id: 'ruin-bridge', x: 77.3, z: 0, ang: 0.06, len: 3.6, wid: 2.6, road: true },
  { id: 'back-lane-bridge', x: 77.37, z: 11.61, ang: -0.17, len: 3.0, wid: 1.7 },
  { id: 'farm-lane-bridge', x: 78.64, z: -9.40, ang: 0, len: 3.0, wid: 1.7 },
  { id: 'watch-bridge', x: 77.1, z: 14.1, ang: -0.03, len: 2.8, wid: 1.6 },          // on the ridge terrace, just above the waterfall
];

const roadBridge = BRIDGES.find(b => b.road);
let bridgeCache;
export function bridgeSpans(roadZ) {
  const { x } = roadBridge;
  const z = roadZ(x), ang = Math.atan(roadZ(x + 0.5) - roadZ(x - 0.5));
  if (bridgeCache?.z !== z || bridgeCache?.ang !== ang) {
    bridgeCache = { z, ang, spans: BRIDGES.map(b => b.road ? { ...b, z, ang } : b) };
  }
  return bridgeCache.spans;
}

// ---------------------------------------------------------------------------------------------- routes
// Every lane ends on another lane, a yard or the road. cls sets width and surface; `cobble` streets are paved.
export const ROUTES = [
  { id: 'back-lane', cls: 'street', w: 1.3, surface: 'dirt', pts: [[-6.6, 8.4], [1, 9.3], [9, 9.9], [18, 10.2], [26, 10.5], [34, 10.1], [42, 9.6], [48, 10.6], [56, 11.9], [65, 12.7], [74, 12.1], [82, 10.6], [89, 8], R(94.6, 1.2)] },
  { id: 'farm-lane', cls: 'street', w: 1.35, surface: 'dirt', pts: [[-3.2, -6.9], [5, -7.5], [13, -7.7], [21, -7.8], [29, -7.5], [37, -7.7], [45, -7.4], [52, -7.9], [61, -8.7], [70, -9.1], [79, -9.4], [87, -8.8], [92, -6.3], R(95.2, -1.2)] },
  { id: 'west-ring', cls: 'lane', w: 1.1, surface: 'dirt', pts: [[-6.6, 8.4], [-6.9, 3], [-6.3, -2.6], [-4.8, -5.6], [-3.2, -6.9]] },
  { id: 'castle-walk', cls: 'street', w: 2.2, surface: 'cobble', pts: [[-2.2, -3.2], [0.6, -3.5], [2.2, -1.8], R(3.6, -0.9)] },
  // cross lanes between the road and the two back streets, placed in the gaps between buildings
  { id: 'x-back-1', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(8.6, 0.9), [8.6, 5.2], [9, 9.9]] },
  { id: 'x-back-2', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(17.6, 0.9), [17.4, 5.8], [18, 10.2]] },
  { id: 'x-back-3', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(32.8, 0.9), [32.6, 5], [33.6, 10.1]] },
  { id: 'x-back-4', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(54.8, 0.9), [55, 6.4], [56, 11.9]] },
  { id: 'x-back-5', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(64.2, 0.9), [64.4, 6.4], [65, 12.7]] },
  { id: 'x-front-1', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(14.9, -0.9), [14.9, -4.2], [13.8, -7.7]] },
  { id: 'x-front-2', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(27.4, -0.9), [27.2, -4.6], [29, -7.5]] },
  { id: 'x-front-3', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(42.4, -0.9), [42.6, -4.4], [45, -7.4]] },
  { id: 'x-front-4', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(60.4, -0.9), [59.4, -5], [61, -8.7]] },
  { id: 'x-front-5', cls: 'lane', w: 0.95, surface: 'dirt', pts: [R(70, -0.9), [70.4, -5], [70, -9.1]] },
  // up to the cottage heights, the orchard and the watch ridge
  { id: 'heights-lane', cls: 'lane', w: 0.95, surface: 'dirt', pts: [[18, 10.2], [17.2, 12.5], [17.6, 16.6], [26, 17.2], [34, 16.8], [42, 16.9], [49.5, 16.6], [50.5, 13.4], [48, 10.6]] },
  { id: 'orchard-lane', cls: 'lane', w: 0.9, surface: 'dirt', pts: [[27, 17.2], [27, 22], [26, 26], [14, 27.4], [4, 27]] },
  { id: 'orchard-lane-east', cls: 'lane', w: 0.9, surface: 'dirt', pts: [[26, 26], [40, 27.4], [54, 26.6]] },
  { id: 'watch-lane', cls: 'lane', w: 0.9, surface: 'dirt', pts: [[56, 11.9], [56.5, 13.2], [58, 14.5], [66, 14.5], [72, 14.3], [77.1, 14.1], [82, 13.9], [87, 13.3], [88.2, 12.6], [88.6, 10.4], [89, 8]] },
  // the farm quarter
  { id: 'lantern-green-lane', cls: 'lane', w: 1.1, surface: 'dirt', pts: [[29, -7.5], [28.8, -9.4], [28.8, -11.4]] },
  { id: 'farm-back-lane', cls: 'lane', w: 1.0, surface: 'dirt', pts: [[-3.2, -6.9], [-1, -12.8], [6.4, -17.6], [14.6, -20.4], [24, -21.6], [34, -20], [42.6, -18.6], [45.8, -14.8], [44.6, -7.4]] },
  { id: 'farm-cross-1', cls: 'path', w: 0.7, surface: 'dirt', pts: [[13, -7.7], [12.2, -14], [13.4, -20.2]] },
  { id: 'farm-cross-3', cls: 'path', w: 0.7, surface: 'dirt', pts: [[37, -7.7], [36.6, -14], [34, -20]] },
  { id: 'harbour-path', cls: 'path', w: 0.84, surface: 'dirt', pts: [[24, -21.6], [24.9, -24], [24.6, -26.7], farmLanding] },
  // the tower country, the shore and the Rift approach
  { id: 'jetty-lane', cls: 'lane', w: 0.9, surface: 'dirt', pts: [[52, -7.9], [51.4, -11.6], [49.8, -15.8], fisherLanding] },
  { id: 'practice-lane', cls: 'lane', w: 0.9, surface: 'dirt', pts: [[61, -8.7], [63.6, -11.2], [67.4, -12.4]] },
  { id: 'rift-lane', cls: 'lane', w: 1.0, surface: 'dirt', pts: [[87, -8.8], [90.4, -10.2], [94.6, -9.4], [97.5, -5.6], R(97.2, -1.4)] },
  { id: 'mine-spur', cls: 'path', w: 0.85, surface: 'dirt', pts: [[45.3, 2.45], [44.6, 3.3], [44.0, 4.2]] },   // the plaza's back step to the mine's forecourt
  { id: 'ruin-walk', cls: 'path', w: 0.7, surface: 'dirt', pts: [R(82.5, 0.9), [83.2, 4.6], [85, 6.6]] },
  // the trail that leaves the Rift plaza for the wilds: it ends at the standing stones
  { id: 'wild-trail', cls: 'path', w: 0.85, surface: 'dirt', pts: [[98.6, -1.2], [103, -2.4], [107.6, -3.9], [111, -3.7]] },
  { id: 'wild-trail-north', cls: 'path', w: 0.7, surface: 'dirt', pts: [[113.5, -2.4], [114.6, 2.4], [117.6, 6.2], [119.8, 8.3]] },
];

// ---------------------------------------------------------------------------------------------- yards and plazas
// Aprons attach a building to a lane. `door` is the point where the building opens and a lane ends.
export const YARDS = [
  { id: 'castle-court', x: 4.6, z: -1.3, rx: 7.2, rz: 3.6, rot: 0, surface: 'cobble' },
  { id: 'well-square', x: 21.2, z: -1.6, rx: 3.6, rz: 1.7, rot: -0.1, surface: 'cobble' },
  { id: 'market-square', x: 27.2, z: 0.2, rx: 4.6, rz: 2.1, rot: 0, surface: 'cobble' },
  { id: 'forge-yard', x: 25, z: -5.3, rx: 3.4, rz: 1.6, rot: 0, surface: 'cobble' },
  { id: 'barn-yard', x: 19.2, z: -6.1, rx: 2.8, rz: 1.3, rot: 0, surface: 'dirt' },
  { id: 'mill-yard', x: 34.8, z: 3.4, rx: 2.6, rz: 1.2, rot: 0, surface: 'dirt' },
  { id: 'gate-plaza', x: 46.6, z: 0.2, rx: 3.8, rz: 2.5, rot: 0, surface: 'cobble' },
  { id: 'mine-yard', x: 42.7, z: 4.7, rx: 3.1, rz: 1.2, rot: 0, surface: 'dirt' },            // the mine's forecourt, where the rail loop and the ore pile lie
  { id: 'lantern-green', x: 28.8, z: -11.8, rx: 5.4, rz: 3.0, rot: 0.05, surface: 'cobble', motif: 'lantern' },   // the village green: laid with a lantern medallion; the touring troupe's stage
  { id: 'practice-yard', x: 67.4, z: -12.6, rx: 4.4, rz: 2.5, rot: 0.1, surface: 'dirt' },
  { id: 'jetty-green', x: 49.6, z: -15.4, rx: 2.4, rz: 1.5, rot: 0.2, surface: 'dirt' },
  { id: 'rift-plaza', x: 95.4, z: -0.6, rx: 3.9, rz: 2.4, rot: 0, surface: 'cobble' },
  { id: 'watch-green', x: 72.5, z: 15.4, rx: 3.4, rz: 1.5, rot: 0, surface: 'dirt' },
  { id: 'stair-landing-1', x: 17.4, z: 14.4, rx: 1.8, rz: 1.2, rot: 0, surface: 'dirt' },
  { id: 'standing-stones', x: 113.5, z: -3.6, rx: 3.3, rz: 1.8, rot: 0, surface: 'dirt', motif: 'rune' },
  { id: 'orchard-press', x: 3.6, z: 26.8, rx: 2.4, rz: 1.3, rot: 0.05, surface: 'dirt' },       // where the orchard lane ends: the cider press
  { id: 'orchard-gate', x: 55.2, z: 26.6, rx: 2.1, rz: 1.2, rot: 0, surface: 'dirt' },          // and its east end: the hay-cart turn
];

// ---------------------------------------------------------------------------------------------- planting
// kind: wheat | rows | pumpkins | flowers | herbs | orchard | paddock. rot turns the plot off the road's axis so
// the farmland does not simply repeat the road's direction.
export const FIELDS = [
  { id: 'f-wheat-a', x: 8, z: -12.8, w: 6.4, d: 3.4, rot: 0.2, kind: 'wheat' },
  { id: 'f-pumpkin', x: 15.4, z: -17.0, w: 3.2, d: 3.0, rot: -0.12, kind: 'pumpkins' },
  { id: 'f-herbs', x: 19.8, z: -13.4, w: 3.8, d: 2.6, rot: 0, kind: 'herbs' },
  { id: 'f-flowers-a', x: 9.8, z: -16.9, w: 2.8, d: 1.6, rot: 0.1, kind: 'flowers' },
  { id: 'f-rows-a', x: 32.2, z: -17.4, w: 4.6, d: 3.0, rot: -0.1, kind: 'rows' },
  { id: 'f-flowers-b', x: 38.8, z: -15.2, w: 4, d: 2.4, rot: 0.08, kind: 'flowers' },
  { id: 'f-wheat-b', x: 42.2, z: -14.0, w: 2.8, d: 2.4, rot: 0.16, kind: 'wheat' },
  { id: 'f-paddock', x: 60.4, z: -15.6, w: 6.6, d: 3.6, rot: -0.1, kind: 'paddock' },
  { id: 'f-rows-b', x: 24.2, z: -17.4, w: 4.6, d: 2.8, rot: 0.06, kind: 'rows' },
  { id: 'g-castle-a', x: -0.6, z: 11.6, w: 5.4, d: 3, rot: 0, kind: 'flowers' },
  { id: 'g-castle-b', x: 8, z: 11.6, w: 5, d: 1.4, rot: 0, kind: 'herbs' },
  { id: 'g-heights-a', x: 21.6, z: 18.5, w: 3.4, d: 1.2, rot: 0, kind: 'flowers' },
  { id: 'g-heights-b', x: 38, z: 18.5, w: 3.8, d: 1.2, rot: 0, kind: 'herbs' },
  { id: 'o-orchard', x: 30, z: 27, w: 44, d: 5.4, rot: 0, kind: 'orchard' },
  { id: 'o-wheat', x: 63, z: 27, w: 10, d: 4.6, rot: 0.1, kind: 'wheat' },
];

// ---------------------------------------------------------------------------------------------- homes and works
// Derived buildings use the same models as the player's cottages. `y` follows the terrace they stand on.
export const HOMES = [
  // cottage heights (raised, facing the back lane)
  { id: 'h-heights-1', x: 22.6, z: 15.2, style: 'tall', roof: 'roofRed', wall: 'wall1', t: 'cottage-heights' },
  { id: 'h-heights-2', x: 28.4, z: 15.6, style: 'cottage', roof: 'roofSand', wall: 'wall3', t: 'cottage-heights' },
  { id: 'h-heights-3', x: 34.6, z: 15.0, style: 'round', roof: 'roofPlum', wall: 'plaster', t: 'cottage-heights' },
  { id: 'h-heights-4', x: 40.4, z: 15.3, style: 'thatch', roof: 'roofSand', wall: 'wall4', t: 'cottage-heights' },
  { id: 'h-heights-5', x: 46.4, z: 15.6, style: 'cottage', roof: 'roofRed', wall: 'wall2', t: 'cottage-heights' },
  { id: 'h-heights-6', x: 19.6, z: 15.4, style: 'cottage', roof: 'roofBlue', wall: 'plaster', t: 'cottage-heights' },
  // castle gardens
  { id: 'h-garden-1', x: 5.6, z: 13.4, style: 'thatch', roof: 'roofMoss', wall: 'wall2', t: 'castle-gardens' },
  { id: 'h-garden-2', x: 11.2, z: 14.2, style: 'cottage', roof: 'roofBlue', wall: 'plaster', t: 'castle-gardens' },
  // orchard terrace
  { id: 'h-orchard-1', x: 16.6, z: 25.6, style: 'thatch', roof: 'roofMoss', wall: 'wall2', t: 'orchard-slope' },
  { id: 'h-orchard-2', x: 39.8, z: 25.8, style: 'cottage', roof: 'roofBlue', wall: 'wall1', t: 'orchard-slope' },
  // watch ridge
  { id: 'h-watch-1', x: 58.6, z: 16.8, style: 'round', roof: 'roofBlue', wall: 'plaster', t: 'watch-ridge' },
  { id: 'h-watch-2', x: 66.6, z: 17.0, style: 'thatch', roof: 'roofSand', wall: 'wall4', t: 'watch-ridge' },
  { id: 'h-watch-3', x: 80.4, z: 16.8, style: 'cottage', roof: 'roofRed', wall: 'wall2', t: 'watch-ridge' },
  // farm quarter and green
  { id: 'h-farm-1', x: 7.4, z: -9.6, style: 'thatch', roof: 'roofSand', wall: 'wall4' },
  { id: 'h-farm-2', x: 15.8, z: -10.6, style: 'cottage', roof: 'roofRed', wall: 'wall1' },
  { id: 'h-farm-3', x: 21.6, z: -10.2, style: 'cottage', roof: 'roofBlue', wall: 'wall3' },   // one storey: the two-storey cottage stood 5.4 u in front of the barn and its roof hid the barn door
  { id: 'h-green-1', x: 35, z: -10.4, style: 'cottage', roof: 'roofRed', wall: 'wall3' },
  { id: 'h-green-2', x: 23, z: -20.4, style: 'thatch', roof: 'roofMoss', wall: 'wall2' },
  { id: 'h-farm-4', x: 41.8, z: -10.2, style: 'cottage', roof: 'roofPlum', wall: 'wall1' },
  { id: 'h-farm-5', x: 47.8, z: -11.2, style: 'thatch', roof: 'roofSand', wall: 'wall2' },
  { id: 'h-farm-6', x: 28.5, z: -19.4, style: 'cottage', roof: 'roofMoss', wall: 'plaster' },
  // fisher and shepherd
  { id: 'h-fisher', x: 47.8, z: -17.8, style: 'thatch', roof: 'roofSand', wall: 'wall4' },
  { id: 'h-shepherd', x: 66.2, z: -17, style: 'cottage', roof: 'roofMoss', wall: 'wall2' },
  { id: 'h-ruin-keeper', x: 81.6, z: -7.4, style: 'round', roof: 'roofPlum', wall: 'plaster' },
];

// ---------------------------------------------------------------------------------------------- hedges, fences, walls
// Lines the eye follows. style: hedge | fence | wall | rail. They keep clear of the routes by construction and end on
// posts, gates and corners instead of floating.
export const LINES = [
  // castle court: a low wall closes the east side; hedges frame the pond walk
  { id: 'court-wall', style: 'wall', pts: [[11.2, -5.0], [11.7, -3.8], [11.5, -2.6]] },
  // heights wall is the terrace edge; hedges guard the lane side of the cottage yards
  { id: 'yard-hedge-1', style: 'hedge', pts: [[20.4, 13.1], [22.2, 13.1]] },
  { id: 'farm-fence-a', style: 'fence', pts: [[4, -11.6], [4.2, -15.2], [10.6, -15.2], [10.6, -11.6]] },
  { id: 'farm-fence-b', style: 'fence', pts: [[17, -15], [20.9, -15], [20.9, -19.6], [17, -19.6], [17, -15]] },
  { id: 'farm-hedge-a', style: 'hedge', pts: [[30.2, -15.4], [35, -15.4]] },
  { id: 'farm-hedge-b', style: 'hedge', pts: [[2.6, -20], [10, -22], [18, -22.8], [23.65, -22.94]] },
  { id: 'paddock-fence', style: 'fence', pts: [[57, -13.4], [64, -13.4], [64.6, -17.4], [56.8, -17.4], [57, -13.4]] },
  { id: 'practice-rail', style: 'rail', pts: [[63.4, -10], [71.4, -10.6]] },
  { id: 'rift-wall-a', style: 'wall', pts: [[85, 4.4], [88.6, 3.4], [90.8, 5]] },
  { id: 'rift-wall-b', style: 'wall', pts: [[85.6, -5.8], [88, -5.2], [89.8, -5.6]] },
  { id: 'orchard-hedge', style: 'hedge', pts: [[1.4, 30.6], [20, 31.4], [40, 31.6], [58, 30.8]] },
  { id: 'watch-fence', style: 'fence', pts: [[55.6, 20], [66, 20.4], [78, 20], [88, 19.4]] },
];

// ---------------------------------------------------------------------------------------------- groves
// Tree clusters. Trees are drawn from sprites in the core and painted as soft crowns on the far land.
export const GROVES = [
  { x: -17, z: 2, rx: 8, rz: 14, n: 26, mix: ['oak', 'birch', 'pine'], s: [0.8, 1.2] },
  { x: -14, z: -14, rx: 7, rz: 8, n: 16, mix: ['oak', 'blossom', 'birch'], s: [0.75, 1.1] },
  { x: 2, z: -17, rx: 6, rz: 3.5, n: 9, mix: ['blossom', 'oak'], s: [0.7, 1] },
  { x: 38, z: 24, rx: 20, rz: 2.2, n: 12, mix: ['oak', 'birch'], s: [0.7, 1] },
  { x: 22, z: 34.5, rx: 30, rz: 5, n: 44, mix: ['pine', 'oak', 'pine'], s: [0.85, 1.3] },
  { x: 72, z: 33, rx: 22, rz: 5, n: 34, mix: ['pine', 'pine', 'oak'], s: [0.9, 1.35] },
  { x: 88, z: 12, rx: 8, rz: 6, n: 14, mix: ['pine', 'oak'], s: [0.8, 1.2] },
  { x: 104, z: 8, rx: 9, rz: 14, n: 30, mix: ['pine', 'pine', 'oak'], s: [0.9, 1.35] },
  { x: 119, z: -9, rx: 10, rz: 7, n: 30, mix: ['pine', 'oak', 'pine'], s: [0.85, 1.35] },
  { x: 124, z: 1, rx: 7, rz: 7, n: 22, mix: ['oak', 'birch', 'pine'], s: [0.8, 1.25] },
  { x: 112, z: 12, rx: 8, rz: 5, n: 18, mix: ['pine', 'oak'], s: [0.85, 1.3] },
  { x: 128, z: 12, rx: 6, rz: 8, n: 18, mix: ['pine', 'pine', 'birch'], s: [0.9, 1.4] },
  { x: 100, z: -6, rx: 6, rz: 5, n: 14, mix: ['pine', 'oak'], s: [0.8, 1.2] },
  { x: -8, z: -47, rx: 3.2, rz: 1.6, n: 4, mix: ['pine', 'oak'], s: [0.65, 0.95] },
  { x: 60, z: -53, rx: 3.8, rz: 1.8, n: 6, mix: ['pine', 'pine', 'oak'], s: [0.7, 1] },
  { x: 74, z: -24, rx: 14, rz: 4.4, n: 18, mix: ['pine', 'oak', 'birch'], s: [0.8, 1.2] },
  { x: 36, z: -26, rx: 14, rz: 3.6, n: 14, mix: ['oak', 'birch', 'blossom'], s: [0.8, 1.1] },
  { x: 14, z: -26, rx: 10, rz: 3, n: 10, mix: ['oak', 'birch'], s: [0.8, 1.1] },
  { x: 79, z: 2, rx: 4.6, rz: 9, n: 12, mix: ['pine', 'oak'], s: [0.8, 1.2] },
  { x: 54, z: 7.6, rx: 4.5, rz: 1.8, n: 4, mix: ['oak', 'birch'], s: [0.75, 1] },
  // trees that line the lanes (single files)
  { line: [[2, 11.6], [14, 11.9], [26, 12.1]], gap: 6.4, mix: ['oak', 'birch', 'blossom'], s: [0.7, 0.95] },
  { line: [[3, -9.8], [14, -9.9], [26, -9.6], [42, -9.8]], gap: 7.6, mix: ['oak', 'birch', 'blossom'], s: [0.7, 0.95] },
  { line: [[52, -9.2], [66, -10.6], [78, -11]], gap: 6.8, mix: ['birch', 'oak'], s: [0.7, 0.95] },
];

// ---------------------------------------------------------------------------------------------- props
// kind is a propSprite kind or a dressing painter in town-dress.js. y is the terrace height when it stands on one.
export const PROPS = [
  { kind: 'lamp', x: 9.6, z: 9.2 }, { kind: 'lamp', x: 26, z: 9.5 }, { kind: 'lamp', x: 42.4, z: 9 }, { kind: 'lamp', x: 65, z: 11.8 },
  { kind: 'lamp', x: 6, z: -6.9 }, { kind: 'lamp', x: 21, z: -7 }, { kind: 'lamp', x: 37, z: -6.9 }, { kind: 'lamp', x: 52.8, z: -7.3 }, { kind: 'lamp', x: 70, z: -8.4 },
  { kind: 'lamp', x: 31.2, z: -8.2 }, { kind: 'lamp', x: 22.6, z: -13.4 }, { kind: 'lamp', x: 35.2, z: -13.6 }, { kind: 'lamp', x: 100.2, z: 3.0 },
  { kind: 'barrel', x: 2.4, z: 27.9 }, { kind: 'crates', x: 4.8, z: 27.9 }, { kind: 'hay', x: 56.4, z: 27.7 },
  { kind: 'crates', x: 20.2, z: -6.2 }, { kind: 'barrel', x: 23.8, z: -6.4 }, { kind: 'crates', x: 35.2, z: 2.2 },
  { kind: 'hay', x: 10.8, z: -9.2 }, { kind: 'hay', x: 19.8, z: -17.4 }, { kind: 'hay', x: 37.6, z: -12.8 }, { kind: 'hay', x: 48.4, z: -14.6 },
  { kind: 'logs', x: 18.2, z: -9.8 }, { kind: 'logs', x: 43.8, z: -11.8 }, { kind: 'barrel', x: 46.6, z: -9.2 },
  { kind: 'sign', x: 25.4, z: -7.1 }, { kind: 'sign', x: 55.2, z: 8.4 }, { kind: 'sign', x: 93, z: -4.4 },
  { kind: 'stones', x: 85.4, z: -4.4 }, { kind: 'stones', x: 90.6, z: 7 }, { kind: 'ruin', x: 91.6, z: -10.4 },
  { kind: 'crates', x: 49.8, z: -14.4 }, { kind: 'barrel', x: 50.8, z: -14.6 },
  // the village green's benches face the stage; the standing stones and the wanderers' camp mark the wilds
  { kind: 'bench', x: 25.2, z: -9.1 }, { kind: 'bench', x: 32.4, z: -9.1 },
  { kind: 'stones', x: 116.3, z: -3.6 }, { kind: 'stones', x: 115, z: -2.4 }, { kind: 'stones', x: 112.1, z: -2.4 }, { kind: 'stones', x: 110.8, z: -3.7 }, { kind: 'stones', x: 112.2, z: -4.9 }, { kind: 'stones', x: 115, z: -4.9 },
  // the practice yard's straw dummies and archery butt, and the paddock's hay and trough
  { kind: 'dummy', x: 69.8, z: -13.4 }, { kind: 'dummy', x: 71.2, z: -11.8 }, { kind: 'target', x: 64.2, z: -10.9 },
  { kind: 'hay', x: 58.6, z: -14.6 }, { kind: 'hay', x: 62.8, z: -16.3 }, { kind: 'barrel', x: 60.6, z: -14.1 },
  { kind: 'sign', x: 100.4, z: -3.3 }, { kind: 'logs', x: 118.4, z: 7.2 }, { kind: 'logs', x: 120.3, z: 6.6 },
];

// ---------------------------------------------------------------------------------------------- the far land
// Mountain ridges behind the town and the shore in front of it, painted into the baked land. Rows run far to near.
export const RANGES = [
  { z: 108, h: 30, seed: 11, haze: 0.62 }, { z: 86, h: 24, seed: 12, haze: 0.5 },
  { z: 68, h: 17, seed: 13, haze: 0.36 }, { z: 50, h: 10, seed: 14, haze: 0.22 },
];
// open ground kept clear of the plan's trees: the critters' meadows and the standing stones
export const CLEARINGS = [{ x: 118.4, z: 3.2, r: 3.4 }, { x: 55, z: -19.2, r: 2.2 }, { x: 113.5, z: -3.6, r: 4.6 }, { x: 46.4, z: 28.5, r: 2.2 }, { x: 22.2, z: 26, r: 1.8 }];
export const SHORE = { z: -34, bay: 0.5 };   // the water begins here
export function shoreAt(x) {
  const zAt = a => SHORE.z + 3.2 * Math.sin(a * 0.045) + 1.6 * Math.sin(a * 0.13 + 1) + 1.1 * Math.cos(a * 0.31);
  const start = Math.floor((x + 100) / 3) * 3 - 100, t = (x - start) / 3;
  return zAt(start) * (1 - t) + zAt(start + 3) * t;
}
export const overWater = (x, z) => z < shoreAt(x) - 0.25 || inLake(x, z);
// the harbour: two small isles, two piers and the boats that belong to them (boats drift gently, drawn live)
export const ISLES = [{ id: 'reed-isle', x: -8, z: -47, rx: 5.4, rz: 3.0 }, { id: 'pine-isle', x: 60, z: -53, rx: 6.4, rz: 3.4 }];
export const BOATS = [
  { id: 'row-farm', kind: 'row', x: 26.6, z: -37.2, hue: 'roofRed' }, { id: 'row-fisher', kind: 'row', x: 58.4, z: -21.8, hue: 'roofBlue' },
  { id: 'sail-west', kind: 'sail', x: 8, z: -45, dx: 7, dz: 2.2, hue: 'roofRed' }, { id: 'sail-east', kind: 'sail', x: 40, z: -51, dx: -6, dz: 1.6, hue: 'roofBlue' },
];

// ---------------------------------------------------------------------------------------------- canonical anchors
// Where the player's own buildings stand by default (their live positions come from the world). The plan keeps clear of
// them and joins their doors to the lanes.
export const CANON = [
  ['castle', 4, 0.6, 5.4], ['pond', 5.2, -4.6, 3.2], ['elder', 16.2, 6.4, 3], ['house', 12, 3.4, 2.2], ['house', 21, 3, 2.2],
  ['house', 30.5, 3.3, 2.2], ['house', 16.5, -3.6, 2.2], ['house', 40, 3.2, 2.2], ['house', 36.5, -3.8, 2.2],
  ['granary', 25.5, 4.6, 3], ['mill', 34.8, 5.3, 2.4], ['forge', 25, -3.3, 2.2], ['mine', 43.5, 5.4, 3.4], ['barn', 19.4, -4.8, 2.6],
  ['well', 19.2, -1.75, 1.2], ['market', 27.4, 1.9, 3], ['bell', 38.4, 5.5, 2], ['conservatory', 13.8, 5.7, 2.6],
  ['library', 22.4, 6.1, 2.4], ['amphitheater', 37.8, -4.9, 3], ['observatory', 58.8, 6.1, 2.4], ['skyharbor', 51, 6.2, 2.6],
  ['spire', 68.4, 6.3, 2.4], ['gate', 46.5, 0, 3], ['tower', 51.5, 2.9, 1.8], ['tower', 56.5, -2.9, 1.8], ['tower', 61.5, 3.1, 1.8],
  ['tower', 66.5, -3, 1.8], ['tower', 71.5, 3.2, 1.8], ['rift', 96, 0, 4],
];
// doors of the canonical buildings, derived from their positions: front doors face the viewer (−z)
export const doorOf = (x, z) => [x, z - 1.15];

// ---------------------------------------------------------------------------------------------- geometry helpers
// Catmull–Rom through the control points, resolved against the live road
export function sampleRoute(route, roadZ, per = 6) {
  const p = route.pts.map((q) => resolvePoint(q, roadZ));
  if (p.length < 3) return p;
  const out = [];
  const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
export function distToLine(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const l = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}
export const inPoly = (x, z, pts) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
// Lantern Vale is the plan's own province. The coast, dune and tundra keep the earlier lowland: the road band and the
// farm side only (z < 7), no raised ground, water or harbour. setProvince is called once a frame by the renderer.
let province = 'vale';
setSeaLine(SHORE.z);
export const setProvince = (p) => { if (p !== province) { province = p; treeCache = null; setSeaLine(p === 'vale' ? SHORE.z : null); } };
export const isVale = () => province === 'vale';
export const lowland = (z) => isVale() || z < 7;
export const terraceAt = (x, z) => (isVale() ? TERRACES.find((t) => inPoly(x, z, t.pts)) || null : null);
export const heightAt = (x, z) => terraceAt(x, z)?.h || 0;
const lakeBanks = new Map(LAKES.map(lake => {
  const points = lakeOutline(lake);
  const shore = points.flatMap(([x, z], i) => {
    const [px, pz] = points[(i + points.length - 1) % points.length];
    const [nx, nz] = points[(i + 1) % points.length];
    return [0, 0.25, 0.5, 0.75].map(t => {
      const u = 1 - t;
      return [x + (u * u * (px - x) + t * t * (nx - x)) / 2, z + (u * u * (pz - z) + t * t * (nz - z)) / 2];
    });
  });
  return [lake, [...shore, shore[0]]];
}));
export function inLake(x, z, pad = 0) {
  return LAKES.some(lake => {
    const span = Math.max(lake.rx, lake.rz) * 1.25 + Math.abs(pad);
    if (Math.abs(x - lake.x) > span || Math.abs(z - lake.z) > span) return false;
    const bank = lakeBanks.get(lake), inside = inPoly(x, z, bank);
    if (pad === 0 || (pad > 0 && inside)) return inside;
    const d = distToLine(x, z, bank);
    return pad > 0 ? d < pad : inside && d > -pad;
  });
}
export function inYard(x, z, pad = 0) {
  return YARDS.some((y) => {
    const c = Math.cos(-y.rot), s = Math.sin(-y.rot), dx = x - y.x, dz = z - y.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return (lx / (y.rx + pad)) ** 2 + (lz / (y.rz + pad)) ** 2 < 1;
  });
}

// the plan's trees: deterministic, placed once, clear of lanes, water, yards, homes and the player's own buildings
let treeCache = null;
export function planTrees(roadZ) {
  const key = 'trees' + roadZ(40).toFixed(2) + province;
  if (treeCache && treeCache.key === key) return treeCache.list;
  const lines = ROUTES.map((r) => sampleRoute(r, roadZ, 4));
  const road = [];
  for (let x = -6; x <= 100; x += 2) road.push([x, roadZ(x)]);
  const bridgeLines = BRIDGES.map((b) => [[b.x, b.z - b.len / 2], [b.x, b.z + b.len / 2]]);
  const clear = (x, z, pad) => {
    if (inLake(x, z, 0.8)) return false;
    if (STREAMS.some((s) => distToLine(x, z, s.pts) < s.w + 0.7)) return false;
    if (distToLine(x, z, road) < 2.0 + pad) return false;
    if (lines.some((l, i) => distToLine(x, z, l) < ROUTES[i].w * 0.5 + 0.55 + pad)) return false;
    if (inYard(x, z, 0.5)) return false;
    if (HOMES.some((h) => Math.hypot(x - h.x, (z - h.z) * 1.15) < 2.5 + pad)) return false;
    if (CANON.some(([, cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 0.6 + pad)) return false;
    if (bridgeLines.some((l) => distToLine(x, z, l) < 2)) return false;
    if (CLEARINGS.some((c) => Math.hypot(x - c.x, (z - c.z) * 1.2) < c.r + pad)) return false;
    if (FIELDS.some((f) => f.kind !== 'orchard' && Math.abs(x - f.x) < f.w / 2 + 0.5 && Math.abs(z - f.z) < f.d / 2 + 0.5)) return false;
    if (Math.abs(z) < 6.6 && x > 3 && x < 97) return false;     // the road band belongs to the kingdom's own buildings
    return true;
  };
  const rng = mulberry(7210);
  const list = [];
  const add = (x, z, mix, s) => {
    if (!lowland(z) || !clear(x, z, 0)) return;
    list.push({ x, z, y: heightAt(x, z), type: mix[Math.floor(rng() * mix.length)], size: s[0] + rng() * (s[1] - s[0]), seed: Math.floor(rng() * 1000) });
  };
  for (const g of GROVES) {
    if (g.line) {
      for (let i = 0; i < g.line.length - 1; i++) {
        const [a, b] = [g.line[i], g.line[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = g.gap * (0.4 + 0.5 * rng()); d < len; d += g.gap * (0.8 + 0.5 * rng())) {
          const t = d / len; add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (rng() - 0.5) * 0.5, g.mix, g.s);
        }
      }
      continue;
    }
    for (let i = 0, tries = 0; i < g.n && tries < g.n * 12; tries++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng());
      const x = g.x + Math.cos(a) * g.rx * r, z = g.z + Math.sin(a) * g.rz * r;
      if (!clear(x, z, 0)) continue;
      add(x, z, g.mix, g.s); i++;
    }
  }
  // the orchard: two rows of fruit trees either side of its lane (blossom and apple), staggered, clear of the lane and houses
  for (const f of FIELDS) {
    if (f.kind !== 'orchard') continue;
    for (const [row, lz] of [[0, -f.d / 2 + 0.55], [1, f.d / 2 - 0.5], [2, 0]]) {
      for (let lx = -f.w / 2 + 1.4 + row * 1.6; lx < f.w / 2 - 1; lx += 3.4 + rng() * 0.9) {
        const x = f.x + lx + (rng() - 0.5) * 0.5, z = f.z + lz + (rng() - 0.5) * 0.35;
        if (clear(x, z, 0)) add(x, z, ['blossom', 'oak', 'oak', 'blossom'], [0.62, 0.82]);
      }
    }
  }
  list.sort((a, b) => (BX * a.x + BZ * a.z) - (BX * b.x + BZ * b.z));
  treeCache = { key, list };
  return list;
}
export function invalidateTownCache() { treeCache = null; }

// door -> lane connectors: from a building's door to the nearest street, yard or road on the same level, so doors meet
// the paths that serve them. Returns [doorX, doorZ, targetX, targetZ, height].
export function connectorsFor(doors, roadZ) {
  const pool = [];
  for (const r of ROUTES) for (const p of sampleRoute(r, roadZ, 3)) pool.push(p);
  for (let x = 4; x <= 95; x += 1.5) pool.push([x, roadZ(x)]);
  for (const y of YARDS) pool.push([y.x, y.z - y.rz * 0.6]);
  const out = [];
  for (const [dx, dz, hh] of doors) {
    const h = hh ?? heightAt(dx, dz);
    let best = null, bd = 7.5;
    for (const p of pool) {
      if (Math.abs(heightAt(p[0], p[1]) - h) > 0.05) continue;
      const d = Math.hypot(p[0] - dx, (p[1] - dz) * 1.1);
      if (d < bd) { bd = d; best = p; }
    }
    if (best && bd > 0.85 && !inYard(dx, dz, -0.2)) out.push([dx, dz, best[0], best[1], h]);
  }
  return out;
}
