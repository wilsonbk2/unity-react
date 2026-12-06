/** Transition policy only. Authored idle samplers, settings and target IDs stay owned by their existing modules. */
export const MOTION_PROFILES = Object.freeze({
  home: { duration: 2.5, stagger: 0.12, bend: 0.10, axis: [1, 0, 0] },
  chaos: { duration: 2.6, stagger: 0.16, bend: 0.20, axis: [0, 1, 0] },
  foundation: { duration: 2.4, stagger: 0.12, bend: 0.13, axis: [1, 0, 0] },
  etl: { duration: 2.0, stagger: 0.14, bend: 0.13, axis: [1, 0, 0] },
  database: { duration: 2.0, stagger: 0.16, bend: 0.13, axis: [0, 1, 0] },
  application: { duration: 2.0, stagger: 0.12, bend: 0.12, axis: [0, 1, 0] },
  ecosystem: { duration: 2.2, stagger: 0.15, bend: 0.14, axis: [1, 0, 0] },
});

export const clamp01 = x => Math.max(0, Math.min(1, x));
export const smoothMotion = x => {
  const t = clamp01(x);
  return t * t * t * (10 + t * (-15 + 6 * t));
};

/** Exact critically damped unit-step response, normalized to a finite window.
 * The outer quintic envelope makes both endpoint derivatives vanish. Keeping
 * a live source means zero blend velocity does NOT mean stopped particles.
 * No numerical integration, frame-rate-dependent damping, or copied code.
 */
export function springPhase(elapsed, duration) {
  const t = clamp01(elapsed / Math.max(0.001, duration));
  const frequency = 4.5;
  const end = 1 - (1 + frequency) * Math.exp(-frequency);
  return (1 - (1 + frequency * t) * Math.exp(-frequency * t)) / end;
}

export function identityNoise(id) {
  let n = Math.imul(id + 1, 1597334677);
  n = Math.imul(n ^ (n >>> 16), 3812015801);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
