import { TAU, fract, smoothstep, shellRadius, shellDepth, SUPERNOVA } from '../chaos/supernovaGeometry.js';
import { SHOCK_ANCHOR, SHOCK_X, SHOCK_Y } from '../chaos/shockwaveAxis.js';
import { unprojectChaosRim } from '../chaos/chaosProjection.js';

// Reassign the existing pool: 74% shell, 8% short paired tails, 18% coherent fronts.
// These constants also drive the native shader's lifetime treatment.
export const CHAOS_FLOW = Object.freeze({ shellEnd: 74, tailEnd: 82,
  tailSpeed: 0.114, tailVariation: 0.066, foldSpeed: 0.105, foldVariation: 0.0 });

let cohortTime = NaN;
const cohortAge = new Float64Array(3), cohortSine = new Float64Array(3), cohortReach = new Float64Array(3), cohortThickness = new Float64Array(3);
function prepareCohorts(time) {
  if (time === cohortTime) return;
  cohortTime = time;
  for (let layer = 0; layer < 3; layer++) {
    const offset = layer === 0 ? 0 : layer === 1 ? 0.32 : 0.71;
    const age = fract(time * CHAOS_FLOW.foldSpeed + offset);
    cohortAge[layer] = age; cohortSine[layer] = Math.sin(Math.PI * age);
    cohortReach[layer] = 0.70 - age * 0.98; cohortThickness[layer] = 0.035 + age * 0.025;
  }
}
export function writeChaosExplosion(state, i, output, offset, frame) {
  const role = i % 100;
  if (state.chaosExplosionsEnabled === false || role < CHAOS_FLOW.shellEnd) return false;
  const { time, projection, clipRadius: r, center } = frame;
  const k = i * 4;
  const s0 = state.seedData[k], s1 = state.seedData[k + 1];
  const s2 = state.seedData[k + 2], s3 = state.seedData[k + 3];
  let x, y, depth;
  if (role < CHAOS_FLOW.tailEnd) {
    const arm = Math.floor(i / 100) % 4;
    const anchor = arm < 2 ? Math.PI + SHOCK_ANCHOR : SHOCK_ANCHOR;
    const fork = arm % 2 === 0 ? 1 : -1;
    const age = fract(s0 + time * (CHAOS_FLOW.tailSpeed + s1 * CHAOS_FLOW.tailVariation));
    // Enter along the actual moving outer shell, then peel into the diagonal.
    const join = smoothstep(0, 0.28, age);
    const angle = anchor - 0.16 * (1 - join);
    const radial = shellRadius(angle, time, frame.timeBreath) * 1.048;
    const travel = Math.max(0, (age - 0.20) / 0.80);
    const distance = travel * (0.43 + s1 * 0.080);
    const sign = arm < 2 ? -1 : 1;
    const directionX = SHOCK_X * sign, directionY = SHOCK_Y * sign;
    const phase = s2 * TAU + travel * 4.5 - time * 0.32;
    const width = (0.012 + Math.sin(Math.PI * travel) * 0.022 + travel * 0.012) * Math.sqrt(s3);
    const sideways = fork * Math.pow(travel, 1.15) * 0.078 + Math.sin(phase) * width;
    x = Math.cos(angle) * SUPERNOVA.axisX * radial + directionX * distance - directionY * sideways;
    y = -Math.sin(angle) * SUPERNOVA.axisY * radial + directionY * distance + directionX * sideways;
    depth = projection.z + shellDepth(angle, time) * 0.38 + Math.cos(phase) * width * 2;
  } else {
    const layer = Math.floor(i / 100) % 3;
    prepareCohorts(time);
    const age = cohortAge[layer];
    const arc = s2 * TAU;
    const phase = arc * 7.0 - time * 0.35 + layer * 1.8;
    const wisp = s1 > 0.76;
    const peeling = wisp ? (s1-0.76)/0.24 : 0;
    const phaseSine = Math.sin(phase);
    const angle = arc + phaseSine*age*(0.014 + peeling*0.12);
    // Three staggered inward shelves: wisps lift away from each descending front.
    const reach = cohortReach[layer];
    const fold = phaseSine * 0.024 * cohortSine[layer];
    const thickness = (s3 - 0.5) * cohortThickness[layer];
    const lift = reach + fold + thickness + peeling * 0.11 * cohortSine[layer];
    const radial = shellRadius(angle, time, frame.timeBreath) * (1.048 + lift);
    x = Math.cos(angle) * SUPERNOVA.axisX * radial;
    y = -Math.sin(angle) * SUPERNOVA.axisY * radial;
    depth = projection.z + shellDepth(angle,time)*0.38 + phaseSine*age*0.06 + (s3-0.5)*0.04;

  }
  unprojectChaosRim(center.x + x * r, center.y + y * r, depth, projection, output, offset);
  return true;
}
