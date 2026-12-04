// Convert the shared outline from screen pixels to the painter's coordinates.
// Big models gain a little weight as the camera approaches them.
export function contourWidth(px, weight = 1) {
  return px * Math.min(1.38, Math.max(0.9, 0.48 + 0.021 / px)) * weight;
}
