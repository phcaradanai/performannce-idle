import { TOWN_LEGACY } from './town-mode.js';
import { HEARTH } from './artdir.js';
// Orthographic ground basis. Positive x leads toward the Rift, positive z
// leads away from the viewer, and height is vertical on screen.
// The camera is a choice, not a rule. Lantern Ink looked along a 30° diagonal from 54° up (every façade turned away from
// the viewer by the same amount, a diamond ground). Hearth Ink looks from the front and a little above: a small yaw so one
// side plane shows, and a low elevation so façades, doors and figures keep their height. The Lab can try other angles
// with angle=<yaw>,<elevation> (degrees); players always get the version's own.
const LAB_ANGLE = (() => {
  try {
    if (typeof location === 'undefined' || window.CD_LAB !== true) return null;
    const a = new URLSearchParams(location.search).get('angle');
    const [y, e] = (a || '').split(',').map(Number);
    return Number.isFinite(y) && Number.isFinite(e) ? [y, e] : null;
  } catch (_) { return null; }
})();
export const VIEW_DEG = LAB_ANGLE || (HEARTH ? [12, 38] : [30, 54]);
const yaw = VIEW_DEG[0] * Math.PI / 180;
const pitch = VIEW_DEG[1] * Math.PI / 180;
export const AX = Math.cos(yaw);
export const AZ = Math.sin(yaw);
export const BX = AZ * Math.sin(pitch);
export const BZ = -AX * Math.sin(pitch);
export const LIFT = Math.cos(pitch);
const determinant = AX * BZ - AZ * BX;
// The two ground directions every painter and rule needs, whatever the camera: toward the viewer (from far to near), and the
// one that runs pure screen-right (a leaning spire sways along it, a front plane is laid along it). Both unit length.
export const VIEWER = (() => { const gx = -AZ / determinant, gz = AX / determinant, l = Math.hypot(gx, gz); return [gx / l, gz / l]; })();
export const GROUND_RIGHT = (() => { const gx = BZ / determinant, gz = -BX / determinant, l = Math.hypot(gx, gz); return [gx / l, gz / l]; })();

export function groundToView(x, z) {
  return [AX * x + AZ * z, BX * x + BZ * z];
}

export function viewToGround(u, v) {
  return [(BZ * u - AZ * v) / determinant, (AX * v - BX * u) / determinant];
}

// Scenic bounds in projected units. The tighter rectangle fits the kingdom
// landmarks at Overview. The shoulders give the camera room to compose a district.
// The rebuilt town (town.js) paints land across the whole pan envelope, so the widest view never shows an edge; the
// earlier layout keeps its own, smaller envelope for the Lab's matched comparisons.
export const frameLimits = TOWN_LEGACY ? { left: -14, top: -27, right: 103, bottom: 62 }
  : HEARTH ? { left: -24, top: -36, right: 122, bottom: 50 } : { left: -24, top: -32, right: 112, bottom: 72 };
export const overviewBounds = TOWN_LEGACY ? { left: -6, top: -16, right: 91, bottom: 48 }
  : HEARTH ? { left: -10, top: -26, right: 97, bottom: 34 } : { left: -10, top: -20, right: 97, bottom: 56 };
// The widest the fullscreen camera may look, in projected units: the baked land (town.js VRECT) is a little larger, so even
// an ultrawide window never shows an unfinished edge. The earlier layout's smaller land has no such rule.
export const landSpan = TOWN_LEGACY ? null : { w: 192, h: 128 };
// The vale's front shore is a line in the ground plane; the camera's centre may drift a few units past it (a harbour, a
// jetty, a boat) but not far enough to leave a screen of open water. The renderer sets it with the province.
let seaZ = null;
export const setSeaLine = (z) => { seaZ = TOWN_LEGACY ? null : z; };
export function seaCeiling(u, margin = 5) {
  if (seaZ == null) return Infinity;
  const x = (u - AZ * seaZ) / AX;
  return BX * x + BZ * seaZ + margin;
}
export const concertCourt = { x: 28.8, z: -11.8 };

export function overviewScale(w, h) {
  return Math.min(w / (overviewBounds.right - overviewBounds.left), h / (overviewBounds.bottom - overviewBounds.top));
}

export function perspectiveScale(w, h) {
  return Math.max(overviewScale(w, h), Math.min(w / 39, h / 28, 41));
}
