// Orthographic ground basis. Positive x leads toward the Rift, positive z
// leads away from the viewer, and height is vertical on screen.
const yaw = Math.PI / 6;
const pitch = Math.PI * 0.30;
export const AX = Math.cos(yaw);
export const AZ = Math.sin(yaw);
export const BX = AZ * Math.sin(pitch);
export const BZ = -AX * Math.sin(pitch);
export const LIFT = Math.cos(pitch);
const determinant = AX * BZ - AZ * BX;

export function groundToView(x, z) {
  return [AX * x + AZ * z, BX * x + BZ * z];
}

export function viewToGround(u, v) {
  return [(BZ * u - AZ * v) / determinant, (AX * v - BX * u) / determinant];
}

// Scenic bounds in projected units. The tighter rectangle fits the kingdom
// landmarks at Overview. The shoulders give the camera room to compose a district.
export const frameLimits = { left: -14, top: -27, right: 103, bottom: 62 };
export const overviewBounds = { left: -6, top: -16, right: 91, bottom: 48 };
export const concertCourt = { x: 28.8, z: -11.8 };

export function overviewScale(w, h) {
  return Math.min(w / (overviewBounds.right - overviewBounds.left), h / (overviewBounds.bottom - overviewBounds.top));
}

export function perspectiveScale(w, h) {
  return Math.max(overviewScale(w, h), Math.min(w / 39, h / 28, 41));
}
