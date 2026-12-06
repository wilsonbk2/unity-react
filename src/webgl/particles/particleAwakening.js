import { sampleOpeningPath } from '../../scenes/openingArt.js';
/**
 * Opening V8.6 — Soft Wake + Restored Hover.
 * Two visible XMB wave sheets enter from the upper-right and lower-right with
 * deliberate separation in the middle. A dense current flows naturally between
 * them toward the UNITY mark, while surface skimmers, wispy spray, and ambient
 * particles extend the composition into the surrounding negative space.
 *
 * All points circulate in time. The brief calls for fluid flow, not a rigid
 * cloud or a group of orbiting objects. No arrays allocated each animation.
 */
const TAU = Math.PI * 2;
const PI = Math.PI;
const SIN = Math.sin;
const fract = x => x - Math.floor(x);
const hash = (i, salt) => fract(SIN((i + 1) * 127.1 + salt * 311.7) * 43758.5453);
const smooth = (lo, hi, x) => { const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

// Must match the authored V8 premium-veil geometry in xmb/spline.js.
const STEPS = 1024;
const xAxis = new Float32Array(STEPS + 1);
const yAxis = new Float32Array(STEPS + 1);
const gap = new Float32Array(STEPS + 1);
const halo = new Float32Array(STEPS + 1);
for (let j = 0; j <= STEPS; j++) {
  const u = j / STEPS;
  const point = sampleOpeningPath(u);
  xAxis[j] = point.x;
  yAxis[j] = point.y;
  gap[j] = point.separation;
  halo[j] = point.throat;
}

export const OPENING_FLOW_SPEC = Object.freeze({
  flowDirection: 'right-to-left',
  convergenceU: 0.46,
  leftExtent: -0.50,
  rightExtent: 1.96,
  particleGroups: ['channel', 'surface-skimming', 'upper-lower-spray', 'rejoining-currents'],
});

export function initializeAwakening(state) {
  const count = state.particleCount;
  if (!Number.isInteger(count) || count < 1) throw new Error('Confluence needs a positive particle count');
  const baseU = new Float32Array(count);
  const offset = new Float32Array(count);
  const depth = new Float32Array(count);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  const mode = new Uint8Array(count);
  const side = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    baseU[i] = hash(i, 1);
    offset[i] = hash(i, 2) * 2 - 1;
    depth[i] = hash(i, 3);
    speed[i] = 0.047 + hash(i, 4) * 0.028;
    phase[i] = hash(i, 5);
    side[i] = hash(i, 6) > .5 ? 1 : -1;
    // 54% channel, 23% wave-surface skimming, 13% wispy spray,
    // 10% particles being pulled back into the flow.
    const group = i % 100;
    mode[i] = group < 54 ? 0 : group < 77 ? 1 : group < 90 ? 2 : 3;
  }
  const result = { count, baseU, offset, depth, speed, phase, mode, side,
    data: new Float32Array(count * 3) };
  state.awakeningGeometry = result;
  return result;
}

export function buildAwakeningTarget(state, output, time = state.time) {
  const g = state.awakeningGeometry?.count === state.particleCount
    ? state.awakeningGeometry : initializeAwakening(state);
  if (!(output instanceof Float32Array) || output.length !== g.count * 3) {
    throw new Error('Confluence output size must match the particle buffer');
  }
  const clock = Number.isFinite(time) ? Math.max(0, time) : 0;
  const portrait = Number.isFinite(state.aspect) && state.aspect < 0.86;
  const pointerX = Number.isFinite(state.pointer?.[0]) ? state.pointer[0] : 0;
  const pointerY = Number.isFinite(state.pointer?.[1]) ? state.pointer[1] : 0;
  for (let i = 0; i < g.count; i++) {
    // Critical: decreasing u moves particles RIGHT -> LEFT.
    const u = fract(g.baseU[i] - clock * g.speed[i]);
    const j = Math.min(STEPS, (u * STEPS) | 0);
    const x0 = xAxis[j];
    const yy = yAxis[j];
    const separation = gap[j];
    const throat = halo[j];
    const n = g.offset[i];
    const rnd = g.depth[i];
    const side = g.side[i];
    const mode = g.mode[i];
    const advect = clock * (0.24 + rnd * 0.18);
    const twist = SIN(u * 15 - advect + g.phase[i] * TAU);
    let y = yy;
    let z = (rnd - .5) * .34;

    if (mode === 0) {
      // High-density luminous core emitted where the sheets almost touch.
      // Widen gently leftward, with flow-aligned eddies.
      const width = 0.040 + .10 * smooth(0.28, 0.05, u) + .13 * smooth(.46, .95, u);
      y += n * width + .016 * twist;
      z += .045 * SIN(u * 10 + advect + g.phase[i] * TAU);
    } else if (mode === 1) {
      // Skim OVER both wave surfaces, tangent to the live ripples.
      const ripple = .040 * SIN(u * 15 - clock * .56 + g.phase[i] * 1.1);
      y += side * (separation + n * (.08 + .05 * (1 - throat)) + ripple);
      z += side * .13 + n * .30;
    } else if (mode === 2) {
      // Wispy particles on BOTH sides of upper and lower curtains.
      const fan = (0.20 + .64 * Math.abs(n)) * (.36 + .64 * smooth(.22, .95, u));
      y += side * (separation + fan) + twist * .07;
      z += n * .48;
    } else {
      // Soft accretion: particle is initially away from the flow then drawn
      // inward near the luminous throat; keeps moving downstream afterward.
      const attraction = 1 - smooth(.26, .53, u);
      y += side * ((separation + .64) * (1 - attraction) + .09 * attraction) + .02 * twist;
      z += (rnd - .5) * .52;
    }

    // V8.6: Restore the natural, non-looping V8.3/V8.4 exit.
    // Tail particles peel outward and drift toward UNITY without orbiting.
    const leftFadeGeometry = smooth(0.012, 0.23, u);
    const tail = 1 - leftFadeGeometry;
    const wrap = tail * tail;
    y += tail * (.05 * n + .013 * twist);
    y += wrap * (0.085 * Math.sin((0.65 + Math.abs(n)) * PI * 0.5) * (n >= 0 ? 1 : -0.8));
    let x = x0 + tail * n * .12 - wrap * (0.10 + 0.05 * Math.abs(n));
    if (mode === 0 || mode === 2) {
      x += wrap * 0.018 * side;
    }

    // Deliberate, light in-scene bending to complement the shared DOM-level
    // parallax of the particles + both XMB wave sheets. Opening only.
    const bend = smooth(0.12, 0.92, u);
    x += pointerX * (0.018 + bend * 0.026);
    y += pointerY * (0.012 + bend * 0.024);
    y += pointerX * (u - 0.38) * 0.016;
    if (portrait) {
      // Compress/right-shift visual into the lower portion of mobile screen.
      x = x * .66 + .30;
      y = y * .49 - .48;
      z *= .72;
    }
    const k = i * 3;
    output[k] = x;
    output[k + 1] = y;
    output[k + 2] = z;
  }
  return output;
}
