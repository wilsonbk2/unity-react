/**
 * Chaos / Supernova Remnant — Delivery 2 geometry model.
 * One connected primary shell with a coherent radius/depth field shared by the
 * native particle engine and the authored optical pass.
 */
export const SUPERNOVA = Object.freeze({
  centerScreenX: 0.588,
  centerScreenY: 0.508,
  radiusInViewportHeight: 0.332,
  axisX: 1.06,
  axisY: 0.92,
  particleBaseRadius: 0.54, // legacy constant: never used by EdgeFlow particle placement
  cavityRadius: 0.61,
});

export const TAU = Math.PI * 2;

/** Convert the optical renderer's pixel-radius rule to vertical clip units.
 * The WebGL particle vertex shader divides world X by aspect, so both axes
 * are expressed in viewport-height units before its perspective transform.
 */
export function shellClipRadius(aspect = 16 / 9) {
  const validAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  return 2 * Math.min(SUPERNOVA.radiusInViewportHeight, validAspect * 0.36);
}

/** Ping-pong motion with zero velocity at BOTH endpoints; no fract() reset. */
export function shockBreath(time) {
  return 0.5 - 0.5 * Math.cos(Math.max(0, time) * 0.78);
}


export function fract(x) { return x - Math.floor(x); }
export function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
export function mix(a, b, t) { return a + (b - a) * t; }
export function hash01(index, salt = 0) {
  return fract(Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453123);
}
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function shellFingerprint(angle) {
  return 1
    + 0.045 * Math.sin(angle * 3.0 + 0.34)
    + 0.026 * Math.cos(angle * 5.0 - 0.61)
    + 0.014 * Math.sin(angle * 8.0 + 1.18)
    + 0.008 * Math.cos(angle * 13.0 - 0.27);
}

export function shellRadius(angle, time = 0, timeBreath = 0.012 * Math.sin(time * 0.83)) {
  const instability =
    0.010 * Math.sin(angle * 11.0 - time * 0.36) +
    0.006 * Math.cos(angle * 17.0 + time * 0.19) +
    0.004 * Math.sin(angle * 23.0 + time * 0.13);
  const breath = 1 + timeBreath + 0.004 * Math.cos(time * 0.41 + angle * 2.0);
  return (shellFingerprint(angle) + instability) * breath;
}

export function shellDepth(angle, time = 0) {
  return (
    0.19 * Math.sin(angle - 0.58) +
    0.085 * Math.sin(angle * 3.0 + 0.91) +
    0.045 * Math.cos(angle * 5.0 - 0.34) +
    0.05 * Math.sin(time * 0.52 + angle * 4.0)
  );
}

export function pulseEnvelope(time, angle) {
  const waveA = Math.pow(0.5 + 0.5 * Math.sin(time * 1.09 - angle * 2.6), 5);
  const waveB = Math.pow(0.5 + 0.5 * Math.sin(time * 0.71 + angle * 4.1 + 1.18), 7);
  return clamp(0.22 + 0.44 * waveA + 0.24 * waveB, 0, 1);
}

export function shellPoint(angle, time, radius = 1) {
  const r = shellRadius(angle, time) * radius;
  return [Math.cos(angle) * SUPERNOVA.axisX * r,
          Math.sin(angle) * SUPERNOVA.axisY * r,
          shellDepth(angle, time) * radius];
}

export function shellNormal2(angle, time, eps = 0.0015) {
  // A 2D normal needs no depth samples or temporary XYZ arrays.
  const a = angle - eps;
  const b = angle + eps;
  const r1 = shellRadius(a, time);
  const r2 = shellRadius(b, time);
  const x1 = Math.cos(a) * SUPERNOVA.axisX * r1;
  const y1 = Math.sin(a) * SUPERNOVA.axisY * r1;
  const x2 = Math.cos(b) * SUPERNOVA.axisX * r2;
  const y2 = Math.sin(b) * SUPERNOVA.axisY * r2;
  const tx = x2 - x1;
  const ty = y2 - y1;
  const len = Math.hypot(tx, ty) || 1;
  // shellPoint traces increasing angle; its outward normal is (dy, -dx).
  return [ty / len, -tx / len];
}

export function worldCenter(aspect = 1.7778) {
  return {
    x: (SUPERNOVA.centerScreenX * 2 - 1) * aspect,
    y: 1 - SUPERNOVA.centerScreenY * 2,
  };
}
