// Camera: one persistent world (x = along the kingdom road, z = depth across it,
// y = height) at a consistent world-unit scale across every dock size, orientation,
// and fullscreen. Resizing changes how much of the world is visible while keeping
// the current zoom and look-at steady.
import { clamp, lerp } from './util.js';
import { AX, AZ, BX, BZ, LIFT, groundToView, viewToGround, frameLimits, overviewBounds, overviewScale, perspectiveScale, landSpan, seaCeiling } from './perspective.js';
import { OVERLOOK } from './artdir.js';

export const LANE = { min: -2, max: 101 };
export const WORLD = { minX: -4, maxX: 103, minZ: -8.5, maxZ: 7.5 };
export const BASE_UNIT = 15; // CSS px per world unit at zoom = 1.0
export const DEPTH_SIDE = 0.54;
export const DEPTH_SHOWCASE = 0.91;
export const HEIGHT_SHOWCASE = 0.84;
const SHEAR_SHOWCASE = 0.29;
// Limits in projected world units, measured above and below the road.
// The lookout is in front of the road; the taller keep and spire share the upper space with the sky.
const SHOWCASE_FRAME = { near: -14, far: 22, townX: 26.5, lookY: 2.8 };
export const DEPTH_TOP = 0.62;
export const HEIGHT_TOP = 0.78;
export const ZMAX = 7.4;
export const TOP_Z_MIN = -8.0;
export const TOP_Z_MAX = 8.0;
export const TOP_Z_CENTER = 0;
export const VANISH = 0.5;
// The castle end of the kingdom: the castle and the duck pond in front of it, as drawn. The renderer replaces the
// castle's numbers with its sprite's own extent (render.js) whenever that sprite is built; these are its usual size.
export const LANDMARKS = {
  castle: { x0: -2.05, x1: 10.05, z: 0.6, top: 15.8 },   // measured from the drawn sprite (padding included)
  pond: { x0: 1.9, x1: 8.5, z0: -6.1, z1: -3.1 },
};
export function setLandmarkExtent(k, box) { if (LANDMARKS[k]) Object.assign(LANDMARKS[k], box); }
// the smallest (x + z·shear) over the castle-end landmarks: how far left they reach on a sheared (Showcase) screen
function landmarkLeft(shear, camZ) {
  const c = LANDMARKS.castle, p = LANDMARKS.pond;
  return Math.min(c.x0 + (c.z - camZ) * shear, p.x0 + (p.z0 - camZ) * shear, p.x0 + (p.z1 - camZ) * shear);
}

export function topShoreZ(x) {
  return 7.15 + 0.22 * Math.sin(x * 0.085) + 0.12 * Math.cos(x * 0.17);
}

export function overlookRidgeZ(x) {
  if (OVERLOOK) return -8.4 + 0.82 * Math.sin(x * 0.091 + 0.35)
    + 0.38 * Math.sin(x * 0.217 - 0.85) + 0.13 * Math.cos(x * 0.56);
  return -7.65 + 0.35 * Math.sin(x * 0.095 - 1.05) + 0.14 * Math.sin(x * 0.21 + 1.2);
}

export function overlookTrailZ(x) {
  return overlookRidgeZ(x) - (OVERLOOK ? 1.40 + 0.39 * Math.sin(x * 0.146 - 1.8) : 1.05);
}
export const OVERLOOK_CONNECTIONS = [22.2, 44.7, 92.4];

export const cam = {
  view: 'side',       // 'side' | 'top'
  edge: 'bottom',     // 'bottom' | 'top' | 'left' | 'right' | 'showcase'
  W: 1200, H: 240, dpr: 1,
  // persistent world-space camera pose (shown & eased target)
  x: 46, z: -0.35, y: 1.85, zoom: 1,
  tx: 46, tz: -0.35, ty: 1.85, tzoom: 1,
  // viewport framing & insets
  insT: 0, insB: 0,
  fx: 0.5, tfx: 0.5,
  inited: false,
  userMoved: false,
  overview: false,
  followActive: false,
  easeRate: 8,
  // derived projection state (kept in sync for all painters)
  anchorX: 600, anchorY: 120,
  k: 15, kz: 15, ks: 15,
  depthF: DEPTH_SIDE,
  heightF: 1,
  camX: 46,
  vx: 0.5,
  groundY: 140, baseY: 900,
  pitch: 0,
  showcase: false,
  perspective: false,
  mirror: false,
  shake: 0,
  sx: 0, sy: 0,
};

let zoomPin = null; // { wx, wz, sx, sy } keeps cursor world point steady during smooth wheel zoom
let sideLookY = cam.y;
let dockPose = null;

function sideDepth() { return cam.showcase ? DEPTH_SHOWCASE : DEPTH_SIDE; }
function sideHeight() { return cam.showcase ? HEIGHT_SHOWCASE : 1; }
function sideShear() { return cam.showcase ? SHEAR_SHOWCASE : 0; }

function showcaseMinZoom(W, H) {
  const width = W + H * SHEAR_SHOWCASE / DEPTH_SHOWCASE;
  const height = SHOWCASE_FRAME.far - SHOWCASE_FRAME.near;
  return Math.max(width / (WORLD.maxX - WORLD.minX), H / height) / BASE_UNIT;
}

function showcasePose(W, H, x, zoom) {
  const y = SHOWCASE_FRAME.lookY;
  const center = (SHOWCASE_FRAME.near + SHOWCASE_FRAME.far) / 2;
  return { x, y, z: (center - y * HEIGHT_SHOWCASE) / DEPTH_SHOWCASE, zoom: Math.max(showcaseMinZoom(W, H), zoom), fx: 0.5 };
}

function freeCenterY() {
  let t = cam.insT || 0, b = cam.insB || 0;
  const cap = cam.H * 0.5;
  if (t + b > cap && t + b > 0) {
    const sc = cap / (t + b);
    t *= sc; b *= sc;
  }
  return t + (cam.H - t - b) / 2;
}

export function overviewPose(view = cam.view, W = cam.W, H = cam.H) {
  const usableH = Math.max(40, H - (cam.insT || 0) - (cam.insB || 0));
  if (view === 'top') {
    const zoom = clamp(Math.min(usableH / (114 * DEPTH_TOP * BASE_UNIT), W / (17.2 * BASE_UNIT)), 0.25, 1.35);
    return { x: 49.5, z: 0, y: 0, zoom, fx: 0.5 };
  }
  if (cam.perspective) {
    const { left, right, top, bottom } = overviewBounds;
    const [x, z] = viewToGround((left + right) / 2, (top + bottom) / 2);
    return { x, z, y: 0, zoom: overviewScale(W, usableH) / BASE_UNIT, fx: 0.5 };
  }
  if (cam.showcase) {
    const x = cam.userMoved || cam.followActive || cam.overview ? cam.x : SHOWCASE_FRAME.townX;
    return showcasePose(W, H, x, 0);
  }
  const zoom = clamp(Math.min(W / (108 * BASE_UNIT), usableH / (18.2 * BASE_UNIT)), 0.22, 1.35);
  const y = H > 420 ? clamp(1.55 + (H - 360) / 260, 1.55, 3.6) : 1.55;
  return { x: 49.5, z: -0.25, y, zoom, fx: 0.5 };
}

export function startingPose(view = cam.view, W = cam.W, H = cam.H, showcase = cam.showcase, perspective = cam.perspective) {
  if (view === 'top') {
    const zoom = clamp(W / 290, 0.92, 1.22);
    return { x: 34, z: 0, y: 0, zoom, fx: 0.5 };
  }
  if (showcase && perspective) {
    return { x: 25, z: -0.9, y: 1, zoom: perspectiveScale(W, H) / BASE_UNIT, fx: 0.5 };
  }
  if (showcase) {
    return showcasePose(W, H, SHOWCASE_FRAME.townX, Math.min(W / (56 * BASE_UNIT), 2.75));
  }
  const zoom = clamp(Math.min(1.02, H / 235), 0.78, 1.05);
  const x = W >= 1100 ? 46 : 28;
  return { x, z: -0.35, y: 1.85, zoom, fx: 0.5 };
}

export function minZoom() {
  if (cam.perspective) {
    const overview = overviewPose().zoom;
    // never look wider than the finished land, whatever the window's shape
    return landSpan ? Math.max(overview, cam.W / (landSpan.w * BASE_UNIT), cam.H / (landSpan.h * BASE_UNIT)) : overview;
  }
  if (cam.showcase && cam.view === 'side') return showcaseMinZoom(cam.W, cam.H);
  return Math.max(0.22, Math.min(0.62, overviewPose(cam.view, cam.W, cam.H).zoom * 0.92));
}
export function maxZoom() {
  return cam.showcase ? Math.max(3.6, minZoom()) : 3.6;
}

// Project the two edges back onto the ground. If an axis cannot fit, center
// its authored interval inside the viewport and share the overhang.
function fitAxis(value, min, max, before, after) {
  const lo = min + before, hi = max - after;
  return lo <= hi ? clamp(value, lo, hi) : (lo + hi) / 2;
}

function clampPose(pose, limitZoom = true) {
  const { view, W, H, mirror } = cam;
  const zoom = limitZoom ? clamp(pose.zoom ?? 1, minZoom(), maxZoom()) : pose.zoom;
  const y = view === 'top' ? clamp(pose.y ?? 0, 0, 2.0) : clamp(pose.y ?? 1.85, 0, 4.2);
  const fx = clamp(pose.fx ?? 0.5, 0.2, 0.8);
  const u = BASE_UNIT * zoom, ax = W * fx, ay = freeCenterY();
  let x = pose.x ?? 46, z = pose.z ?? 0;
  if (cam.perspective) {
    const { left, top, right, bottom } = frameLimits;
    const [u0, v0] = groundToView(x, z);
    const broad = W / u > right - left;
    const tall = H / u > bottom - top;
    const cu = broad ? (overviewBounds.left + overviewBounds.right) / 2 + (ax - W / 2) / u
      : fitAxis(u0, left, right, ax / u, (W - ax) / u);
    const cv = tall ? (overviewBounds.top + overviewBounds.bottom) / 2 + (ay - H / 2) / u
      // the centre may not drift far past the front shore: the widest pan still has the town on screen, not a field of water
      : Math.min(fitAxis(v0 - y * LIFT, top, bottom, ay / u, (H - ay) / u), seaCeiling(cu, 4.5));
    [x, z] = viewToGround(cu, cv + y * LIFT);
  } else if (view === 'side') {
    const depth = sideDepth(), lift = y * sideHeight() / depth, shear = sideShear();
    const farZ = ay / (u * depth) + lift, nearZ = (ay - H) / (u * depth) + lift;
    if (cam.showcase) z = (fitAxis(z * depth + y * sideHeight(), SHOWCASE_FRAME.near, SHOWCASE_FRAME.far, (H - ay) / u, ay / u) - y * sideHeight()) / depth;
    // Left limit: the far (top) row stops at the world's edge. On the sheared Showcase screen the near rows sit further
    // left, so that alone keeps the castle end out of reach; the limit also lets the castle and the pond in front of it
    // come fully into view (with a margin), but never past the point where the near (bottom) row reaches the edge.
    // The widest Showcase frame stays exactly as authored (the world's edge holds on every row); the reach eases in
    // over the first steps of zoom.
    let before = ax / u + shear * farZ;
    if (shear) {
      const zMin = minZoom(), relax = clamp((zoom - zMin) / (zMin * 0.1), 0, 1);
      const reach = Math.max(ax / u + shear * nearZ, Math.min(before, landmarkLeft(shear, z) + ax / u - 0.7 - WORLD.minX));
      before += (reach - before) * relax;
    }
    x = fitAxis(x, WORLD.minX, WORLD.maxX, before, (W - ax) / u - shear * nearZ);
    if (!cam.showcase) {
      // Narrow horizontal docks expose a shoulder of sky above the ground and turf below it.
      z = fitAxis(z + lift, WORLD.minZ - 9, WORLD.maxZ + 17, (H - ay) / (u * depth), ay / (u * depth)) - lift;
    }
  } else {
    const lift = y * HEIGHT_TOP / DEPTH_TOP;
    x = fitAxis(x + lift, WORLD.minX, WORLD.maxX, (H - ay) / (u * DEPTH_TOP), ay / (u * DEPTH_TOP)) - lift;
    // Expose the shoreline and the foreground lip around the playable depth.
    const left = ax / u, right = (W - ax) / u;
    z = fitAxis(z, WORLD.minZ - 3.5, WORLD.maxZ + 4.5, mirror ? right : left, mirror ? left : right);
  }
  return { x, z, y, zoom, fx };
}

function constrainShownPose() {
  const { x, z } = clampPose(cam, false);
  cam.x = x; cam.z = z;
}

function syncDerived() {
  const u = BASE_UNIT * cam.zoom;
  cam.anchorX = cam.W * cam.fx;
  cam.anchorY = freeCenterY();
  cam.camX = cam.x;
  cam.vx = cam.fx;
  cam.ks = u;
  cam.kz = u;
  cam.pitch = 0;
  if (cam.view === 'side') {
    cam.k = u;
    cam.depthF = sideDepth();
    cam.heightF = sideHeight();
    cam.pitch = sideShear();
    cam.groundY = cam.anchorY + (cam.z * cam.depthF + cam.y * cam.heightF) * u;
    if (cam.perspective) {
      cam.depthF = -BZ;
      cam.heightF = LIFT;
      cam.pitch = AZ;
      cam.groundY = cam.anchorY - cam.y * LIFT * u;
    }
  } else {
    cam.k = u * DEPTH_TOP;
    cam.depthF = DEPTH_TOP;
    cam.heightF = HEIGHT_TOP;
    cam.baseY = cam.anchorY + (cam.x * DEPTH_TOP + cam.y * HEIGHT_TOP) * u;
  }
}

export function setCamInsets(top = 0, bottom = 0) {
  const nt = Math.max(0, Math.round(top || 0));
  const nb = Math.max(0, Math.round(bottom || 0));
  if (nt === cam.insT && nb === cam.insB) return;
  cam.insT = nt;
  cam.insB = nb;
  constrainShownPose();
  syncDerived();
}

export function markCameraMoved() {
  cam.userMoved = true;
  cam.overview = false;
}

export function setCameraPose(pose) {
  const c = clampPose(pose);
  cam.x = cam.tx = c.x;
  cam.z = cam.tz = c.z;
  cam.y = cam.ty = c.y;
  cam.zoom = cam.tzoom = c.zoom;
  cam.fx = cam.tfx = c.fx;
  zoomPin = null;
  syncDerived();
}

export function setCameraTarget(x, z, y, zoom, opts = {}) {
  const c = clampPose({
    x: x ?? cam.tx,
    z: z ?? cam.tz,
    y: y ?? cam.ty,
    zoom: zoom ?? cam.tzoom,
    fx: opts.fx ?? cam.tfx,
  });
  cam.tx = c.x; cam.tz = c.z; cam.ty = c.y; cam.tzoom = c.zoom; cam.tfx = c.fx;
  if (opts.easeRate != null) cam.easeRate = opts.easeRate;
  zoomPin = null;
  if (opts.immediate) {
    cam.x = c.x; cam.z = c.z; cam.y = c.y; cam.zoom = c.zoom; cam.fx = c.fx;
    syncDerived();
  }
}

export function setOverview(immediate = false) {
  const p = overviewPose(cam.view, cam.W, cam.H);
  cam.overview = true;
  cam.userMoved = false;
  cam.followActive = false;
  setCameraTarget(p.x, p.z, p.y, p.zoom, { fx: p.fx, easeRate: 7, immediate });
}

export function panByScreenDelta(dx, dy) {
  const u = BASE_UNIT * cam.zoom;
  if (u <= 0) return;
  zoomPin = null;
  cam.userMoved = true;
  cam.overview = false;
  let nx = cam.x, nz = cam.z;
  if (cam.perspective) {
    const [dxw, dzw] = viewToGround(dx / u, dy / u);
    nx -= dxw; nz -= dzw;
  } else if (cam.view === 'side') {
    const dz = dy / (u * cam.depthF);
    nx -= dx / u + dz * cam.pitch;
    nz += dz;
  } else {
    const dirZ = cam.mirror ? -1 : 1;
    nz -= (dx * dirZ) / u;
    nx += dy / (u * DEPTH_TOP);
  }
  const c = clampPose({ x: nx, z: nz, y: cam.y, zoom: cam.zoom, fx: cam.fx }, false);
  cam.x = cam.tx = c.x;
  cam.z = cam.tz = c.z;
  cam.ty = cam.y;
  cam.tzoom = cam.zoom;
  cam.tfx = cam.fx;
  syncDerived();
}

function pinLookAt(wx, wz, sx, sy, zoom) {
  const u = BASE_UNIT * zoom;
  const dx = (sx - cam.W * cam.fx) / u, dy = (freeCenterY() - sy) / u;
  if (cam.perspective) {
    const [ox, oz] = viewToGround(dx, -dy - cam.y * LIFT);
    return [wx - ox, wz - oz];
  }
  if (cam.view === 'side') {
    const dz = (dy + cam.y * cam.heightF) / cam.depthF;
    return [wx - dx + cam.pitch * dz, wz - dz];
  }
  return [wx - (dy + cam.y * HEIGHT_TOP) / DEPTH_TOP, wz - dx * (cam.mirror ? -1 : 1)];
}

export function zoomAtScreen(sx, sy, factor, opts = {}) {
  if (!Number.isFinite(factor) || factor <= 0) return;
  const [wx, wz] = screenToWorld(sx, sy, 0);
  const nextZoom = clamp(cam.tzoom * factor, minZoom(), maxZoom());
  cam.userMoved = true;
  cam.overview = false;
  // Solve target (tx, tz) so (wx, wz) lands on (sx, sy) at nextZoom
  const [nx, nz] = pinLookAt(wx, wz, sx, sy, nextZoom);
  const c = clampPose({ x: nx, z: nz, y: cam.y, zoom: nextZoom, fx: cam.fx });
  cam.tx = c.x;
  cam.tz = c.z;
  cam.ty = c.y;
  cam.tfx = c.fx;
  cam.tzoom = c.zoom;
  if (opts.immediate) {
    cam.x = c.x; cam.z = c.z; cam.zoom = c.zoom;
    zoomPin = null;
    syncDerived();
  } else {
    zoomPin = { wx, wz, sx, sy };
  }
}

export function configure(view, W, H, dpr, showcase = false, mirror = false, edge = 'bottom', baseline = false) {
  const prevPerspective = cam.perspective;
  const prevView = cam.view;
  const perspective = showcase && view === 'side' && !baseline;
  if (cam.inited && perspective && !prevPerspective) {
    const { x, z, y, zoom, fx, overview, userMoved } = cam;
    dockPose = { x, z, y, zoom, fx, overview, userMoved, view: prevView };
  }
  const prevShowcase = cam.showcase;
  if (view !== prevView || W !== cam.W || H !== cam.H || showcase !== prevShowcase || mirror !== cam.mirror) zoomPin = null;
  cam.view = view; cam.edge = edge; cam.W = Math.max(1, W); cam.H = Math.max(1, H); cam.dpr = dpr;
  cam.showcase = showcase; cam.mirror = mirror;
  cam.perspective = perspective;

  if (!cam.inited) {
    cam.inited = true;
    dockPose = null;
    setCameraPose(startingPose(view, cam.W, cam.H, showcase));
    return;
  }

  if (!perspective && prevPerspective && !cam.followActive) {
    cam.userMoved = dockPose?.userMoved ?? false;
    cam.overview = dockPose?.overview ?? false;
    if (cam.overview) setOverview(true);
    else if (dockPose?.view === view) setCameraPose(dockPose);
    else setCameraPose(startingPose());
    return;
  }
  if (perspective && cam.overview) { setOverview(true); return; }
  if (perspective && !cam.followActive && (!prevPerspective || !cam.userMoved)) {
    setCameraPose(startingPose());
    return;
  }

  const min = minZoom(), max = maxZoom();
  cam.zoom = clamp(cam.zoom, min, max);
  cam.tzoom = clamp(cam.tzoom, min, max);

  if (view !== prevView) {
    if (prevView === 'side') sideLookY = cam.y;
    if (cam.overview || cam.userMoved || cam.followActive) {
      // The top projection looks along the ground. Restore the chosen viewing height on return.
      cam.y = cam.ty = view === 'top' ? 0 : sideLookY;
      cam.fx = cam.tfx = 0.5;
      constrainShownPose();
      syncDerived();
    } else {
      setCameraPose(startingPose(view, cam.W, cam.H, showcase));
    }
    return;
  }

  // Same orientation resize: keep current zoom and look-at world point steady!
  if (!cam.userMoved && !cam.overview && !cam.followActive && showcase && !prevShowcase) {
    // Entering fullscreen from an untouched default dock gives a composed showcase frame
    setCameraPose(startingPose(view, cam.W, cam.H, true));
    return;
  }
  // Never reset camera on dock resize or when returning from fullscreen
  constrainShownPose();
  syncDerived();
}

export function horizonY() {
  if (cam.perspective) return cam.H * 0.10;
  return cam.groundY - ZMAX * cam.k * cam.depthF;
}

// World-anchored near overlook crest (side) or valley foot (top).
export function overlookY(u, cross = 0) {
  if (cam.view === 'top') {
    const sx = u * cam.W;
    const wz = cam.z + ((sx - cam.anchorX) * (cam.mirror ? -1 : 1)) / Math.max(1, cam.ks);
    const footX = -4.2 + 0.45 * Math.sin(wz * 0.55) - cross * 0.85;
    return P(footX, wz, 0)[1];
  }
  return overlookScreenY(u, (x) => overlookRidgeZ(x) - cross * 0.85);
}

function overlookScreenY(u, terrainZ) {
  if (cam.perspective) {
    const offset = (u * cam.W - cam.anchorX - cam.sx) / cam.ks + AX * cam.x + AZ * cam.z;
    let x = offset / AX;
    for (let i = 0; i < 5; i++) x = (offset - AZ * terrainZ(x)) / AX;
    return P(x, terrainZ(x), 0)[1];
  }
  const fromScreen = cam.x + (u * cam.W - cam.anchorX - cam.sx) / Math.max(1, cam.k);
  let x = fromScreen;
  for (let i = 0; i < 3; i++) x = fromScreen - cam.pitch * (terrainZ(x) - cam.z);
  return P(x, terrainZ(x), 0)[1];
}

// The foreground route stays anchored on the overlook trail in world space across pan, zoom, and resize.
export function foregroundY(u) {
  if (cam.view === 'side' && OVERLOOK) return overlookScreenY(u, overlookTrailZ);
  const y = overlookY(u, 1.2);
  if (cam.view === 'top') return Math.min(y, cam.H - Math.max(16, cam.H * 0.08));
  return y;
}

export function sceneryScale(_x, _z) {
  return 1;
}

export function visibleSpan() {
  return cam.view === 'side' ? cam.W / Math.max(1, cam.k) : cam.H / Math.max(1, cam.k);
}

export function updateCam(dt, reduced = false) {
  if (cam.inited) {
    const kPos = reduced ? 1 : 1 - Math.exp(-dt * (cam.easeRate || 8));
    const kZoom = reduced ? 1 : 1 - Math.exp(-dt * 16);
    if (zoomPin) {
      cam.zoom = lerp(cam.zoom, cam.tzoom, kZoom);
      if (Math.abs(cam.zoom - cam.tzoom) < 0.001) cam.zoom = cam.tzoom;
      [cam.x, cam.z] = pinLookAt(zoomPin.wx, zoomPin.wz, zoomPin.sx, zoomPin.sy, cam.zoom);
      if (cam.zoom === cam.tzoom) zoomPin = null;
    } else {
      const goal = clampPose({ x: cam.tx, z: cam.tz, y: cam.ty, zoom: cam.tzoom, fx: cam.tfx }, false);
      cam.x = lerp(cam.x, goal.x, kPos);
      cam.z = lerp(cam.z, goal.z, kPos);
      cam.y = lerp(cam.y, cam.ty, kPos);
      cam.zoom = lerp(cam.zoom, cam.tzoom, kZoom);
      cam.fx = lerp(cam.fx, cam.tfx, kPos);
      if (Math.abs(cam.x - goal.x) < 0.002) cam.x = goal.x;
      if (Math.abs(cam.z - goal.z) < 0.002) cam.z = goal.z;
      if (Math.abs(cam.y - cam.ty) < 0.002) cam.y = cam.ty;
      if (Math.abs(cam.zoom - cam.tzoom) < 0.001) cam.zoom = cam.tzoom;
      if (Math.abs(cam.fx - cam.tfx) < 0.001) cam.fx = cam.tfx;
    }
    constrainShownPose();
    syncDerived();
  }
  if (cam.shake > 0) {
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    const m = cam.shake * cam.shake * 6;
    const sx = (Math.random() - 0.5) * m, sy = (Math.random() - 0.5) * m;
    if (cam.perspective) {
      const [dx, dz] = viewToGround(sx / cam.ks, sy / cam.ks);
      const bounded = clampPose({ ...cam, x: cam.x - dx, z: cam.z - dz }, false);
      const [du, dv] = groundToView(cam.x - bounded.x, cam.z - bounded.z);
      cam.sx = du * cam.ks; cam.sy = dv * cam.ks;
      return;
    }
    const mirrorSign = cam.mirror ? -1 : 1;
    const side = cam.view === 'side';
    const z = cam.z + (side ? sy / (cam.k * cam.depthF) : -sx * mirrorSign / cam.kz);
    const x = cam.x + (side ? -sx / cam.k - cam.pitch * (z - cam.z) : sy / cam.k);
    const bounded = clampPose({ ...cam, x, z }, false);
    cam.sx = side ? (cam.x - bounded.x + cam.pitch * (cam.z - bounded.z)) * cam.k : (cam.z - bounded.z) * cam.kz * mirrorSign;
    cam.sy = side ? (bounded.z - cam.z) * cam.k * cam.depthF : (bounded.x - cam.x) * cam.k;
  } else { cam.sx = cam.sy = 0; }
}

// world -> screen (CSS px). Returns a reused array: copy if you keep it.
const out = [0, 0];
export function P(x, z, y = 0) {
  const u = cam.ks;
  if (cam.perspective) {
    const dx = x - cam.x, dz = z - cam.z;
    out[0] = cam.anchorX + (AX * dx + AZ * dz) * u + cam.sx;
    out[1] = cam.anchorY + (BX * dx + BZ * dz - (y - cam.y) * LIFT) * u + cam.sy;
  } else if (cam.view === 'side') {
    out[0] = cam.anchorX + (x - cam.x + (z - cam.z) * cam.pitch) * u + cam.sx;
    out[1] = cam.anchorY - ((z - cam.z) * cam.depthF + (y - cam.y) * cam.heightF) * u + cam.sy;
  } else {
    const dirZ = cam.mirror ? -1 : 1;
    out[0] = cam.anchorX + (z - cam.z) * dirZ * u + cam.sx;
    out[1] = cam.anchorY - ((x - cam.x) * DEPTH_TOP + (y - cam.y) * HEIGHT_TOP) * u + cam.sy;
  }
  return out;
}
export function Pc(x, z, y = 0) { const p = P(x, z, y); return [p[0], p[1]]; }

export function screenToWorld(sx, sy, y = 0) {
  const u = Math.max(0.01, cam.ks);
  if (cam.perspective) {
    const [dx, dz] = viewToGround((sx - cam.sx - cam.anchorX) / u, (sy - cam.sy - cam.anchorY) / u + (y - cam.y) * LIFT);
    return [cam.x + dx, cam.z + dz];
  }
  if (cam.view === 'side') {
    const wz = cam.z + ((cam.anchorY + cam.sy - sy) / u - (y - cam.y) * cam.heightF) / cam.depthF;
    const wx = cam.x + (sx - cam.sx - cam.anchorX) / u - (wz - cam.z) * cam.pitch;
    return [wx, wz];
  }
  const dirZ = cam.mirror ? -1 : 1;
  const wx = cam.x + ((cam.anchorY + cam.sy - sy) / u - (y - cam.y) * HEIGHT_TOP) / DEPTH_TOP;
  const wz = cam.z + ((sx - cam.sx - cam.anchorX) * dirZ) / u;
  return [wx, wz];
}

// sort key: draw far things first
export function depthKey(x, z) {
  if (cam.perspective) return (BX * x + BZ * z) * 10;
  return cam.view === 'side' ? -z * 10 + x * 0.001 : -x * 10 + (cam.mirror ? z : -z) * 0.001;
}

// Is a world x inside the visible span (with margin, in units)?
export function onScreenX(x, m = 6) {
  if (cam.perspective) {
    const left = screenToWorld(0, 0)[0], right = screenToWorld(cam.W, cam.H)[0];
    return x >= left - m && x <= right + m;
  }
  const side = cam.view === 'side';
  return x >= screenToWorld(0, side ? 0 : cam.H)[0] - m && x <= screenToWorld(cam.W, side ? cam.H : 0)[0] + m;
}

export function inView(x, z, mx = 6, mz = 4) {
  if (cam.perspective) {
    const [sx, sy] = P(x, z);
    return sx >= -mx * cam.ks && sx <= cam.W + mx * cam.ks
      && sy >= -mz * cam.ks && sy <= cam.H + (mz + 5) * cam.ks;
  }
  if (cam.view === 'side') {
    const halfZ = (cam.H * 0.5) / Math.max(1, cam.k * cam.depthF);
    return onScreenX(x, mx) && Math.abs(z - cam.z) <= halfZ + mz + 5;
  }
  const halfX = (cam.H * 0.5) / Math.max(1, cam.k);
  const halfZ = (cam.W * 0.5) / Math.max(1, cam.kz);
  return Math.abs(x - cam.x) <= halfX + mx + 4 && Math.abs(z - cam.z) <= halfZ + mz;
}
