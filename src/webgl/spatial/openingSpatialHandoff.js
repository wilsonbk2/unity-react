/**
 * Phase 6 V3 — smooth 3D-editor transform handoff for journeys touching Opening.
 * Keeps the outgoing WORLD transform during the first morph frame; interpolate
 * to the destination transform using the same easing as particleTransitions.
 * Does not write user settings or change other scene renderers.
 */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const keys = Object.freeze([
  'positionX', 'positionY', 'positionZ', 'rotationX', 'rotationY',
  'rotationZ', 'scaleX', 'scaleY', 'scaleZ', 'cameraDistance',
  'perspectiveStrength', 'minZ', 'maxZ',
]);

export function openingHandoffWeight(elapsed, duration) {
  const t = clamp(duration > 0 ? elapsed / duration : 1, 0, 1);
  const cubic = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  return 0.70 * cubic + 0.30 * t;
}

export function interpolateOpeningSpatial(from, to, weight) {
  const t = clamp(weight, 0, 1);
  const result = { ...to };
  for (const key of keys) {
    if (Number.isFinite(from?.[key]) && Number.isFinite(to?.[key])) {
      result[key] = from[key] + (to[key] - from[key]) * t;
    }
  }
  // Do not let perspective depth range invert mid-morph.
  if (result.minZ >= result.maxZ) result.maxZ = result.minZ + 0.01;
  return result;
}
