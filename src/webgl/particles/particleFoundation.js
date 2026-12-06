import { getStreamMotion } from "./particleStreamMotion";
/*
 * particleFoundation.js
 *
 * Owns Foundation structural-wave geometry and live XYZ positions.
 * Preserves the original wave parameters, secondary-particle behavior,
 * phase offsets, and helper-wave sampling. Final camera projection belongs
 * to shaders.js; this module returns world-space XYZ coordinates.
 */

const TAU = Math.PI * 2;

export const FOUNDATION_LAYER_COUNT = 1;

export const FOUNDATION_MAIN_WAVE_SIZE = 1.00;
export const FOUNDATION_SECONDARY_WAVE_SIZE = 0.14;

export const FOUNDATION_MAIN_WAVE_SPEED = 0.40;
export const FOUNDATION_SECONDARY_WAVE_SPEED = 0.43;

export const FOUNDATION_MAIN_WAVE_PHASE = 0.00;
export const FOUNDATION_SECONDARY_WAVE_PHASE = 0.22;

export const FOUNDATION_MAIN_WAVE_AMPLITUDE = 0.19;
export const FOUNDATION_SECONDARY_WAVE_AMPLITUDE = 0.095;

export const FOUNDATION_SECONDARY_VERTICAL_OFFSET = 0.012;
export const FOUNDATION_SECONDARY_PARTICLE_RATIO = 0.30;

export const FOUNDATION_VERTICAL_SPREAD = 0.60;
export const FOUNDATION_WIDTH = 2.75;

export const FOUNDATION_CAMERA = 2.65;
export const FOUNDATION_MAX_Z = 1.15;
export const FOUNDATION_MIN_Z = -0.85;

export const FOUNDATION_RIBBON_HEIGHT = 0.05;
export const FOUNDATION_HANDOFF_MOTION = 0.70;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/*
 * Keeps the original classification rule: seed C determines whether
 * a structural particle belongs to the secondary wave.
 */
export function isSecondaryWaveParticle(state, index) {
  return (
    state.seedData[index * 4 + 2] <
    FOUNDATION_SECONDARY_PARTICLE_RATIO
  );
}

/*
 * Calculates one structural Foundation particle in world-space XYZ.
 * Wave equations are preserved from the working implementation.
 */
export function getFoundationPoint(
  state,
  index,
  targetTime = state.time + state.foundationPhaseOffset,
  output,
) {
  const seedOffset = index * 4;

  const seedA = state.seedData[seedOffset];
  const seedB = state.seedData[seedOffset + 1];
  const seedC = state.seedData[seedOffset + 2];
  const seedD = state.seedData[seedOffset + 3];

  const isSecondary = isSecondaryWaveParticle(state, index);
  const motion = getStreamMotion(isSecondary ? "secondary" : "main");

  const particlesPerLayer = Math.max(
    1,
    Math.ceil(
      state.particleCount / FOUNDATION_LAYER_COUNT,
    ),
  );

  const layer = index % FOUNDATION_LAYER_COUNT;
  const laneIndex = Math.floor(
    index / FOUNDATION_LAYER_COUNT,
  );

  const u = particlesPerLayer <= 1
    ? 0.5
    : clamp(
        laneIndex / (particlesPerLayer - 1),
        0,
        1,
      );

  const horizontalReach =
    FOUNDATION_WIDTH * state.aspect;

  const x =
    lerp(
      -horizontalReach,
      horizontalReach,
      u,
    ) +
    (seedA - 0.5) *
      0.035 *
      state.aspect;

  const layerT = FOUNDATION_LAYER_COUNT <= 1
    ? 0.5
    : layer / (FOUNDATION_LAYER_COUNT - 1);

  const baseY =
    (layerT - 0.5) *
      FOUNDATION_VERTICAL_SPREAD +
    (seedB - 0.5) * 0.035;

  const basePhase =
    layer * 0.62 +
    seedC * 0.9;

  const waveSize = isSecondary
    ? (FOUNDATION_SECONDARY_WAVE_SIZE * motion.oscillation)
    : (FOUNDATION_MAIN_WAVE_SIZE * motion.oscillation);

  const waveSpeed = isSecondary
    ? FOUNDATION_SECONDARY_WAVE_SPEED
    : FOUNDATION_MAIN_WAVE_SPEED;

  const wavePhase = isSecondary
    ? (FOUNDATION_SECONDARY_WAVE_PHASE + motion.phase)
    : (FOUNDATION_MAIN_WAVE_PHASE + motion.phase);

  const broadAmplitude = isSecondary
    ? (FOUNDATION_SECONDARY_WAVE_AMPLITUDE * motion.amplitude)
    : (FOUNDATION_MAIN_WAVE_AMPLITUDE * motion.amplitude);

  const primary =
    Math.sin(
      u * TAU * (0.82 * motion.sineFrequency) +
      basePhase +
      wavePhase +
      (targetTime * motion.speed) * waveSpeed,
    ) *
    broadAmplitude *
    waveSize;

  const secondary =
    Math.sin(
      u * TAU * (1.75 * motion.sineFrequency) -
      basePhase * 1.7 +
      wavePhase * 0.55 +
      (targetTime * motion.speed) * waveSpeed * 0.61 +
      seedD * TAU,
    ) *
    (isSecondary ? 0.032 : 0.075) *
    waveSize;

  const fine =
    Math.sin(
      u * TAU * (4.2 * motion.sineFrequency) +
      basePhase * 2.2 -
      (targetTime * motion.speed) * (isSecondary ? 0.30 : 0.22),
    ) *
    (isSecondary ? 0.014 : 0.026);

  const waveOffset = isSecondary
    ? FOUNDATION_SECONDARY_VERTICAL_OFFSET
    : 0;

  const sheetOffset =
    (seedD - 0.5) *
    FOUNDATION_RIBBON_HEIGHT *
    (isSecondary ? 0.60 : 1.0);

  const y =
    baseY +
    primary +
    secondary +
    fine +
    sheetOffset +
    waveOffset;

  const depthPrimary =
    Math.sin(
      u * TAU * (0.66 * motion.sineFrequency) +
      basePhase +
      wavePhase +
      (targetTime * motion.speed) * (isSecondary ? 0.54 : 0.42),
    ) *
    (isSecondary ? 0.42 : 0.62) *
    waveSize;

  const depthSecondary =
    Math.cos(
      u * TAU * (1.35 * motion.cosineFrequency) -
      basePhase * 0.8 -
      (targetTime * motion.speed) * (isSecondary ? 0.31 : 0.24),
    ) *
    (isSecondary ? 0.15 : 0.23);

  const layerDepth =
    (layerT - 0.5) * 0.11;

  const z = clamp(
    depthPrimary +
    depthSecondary +
    layerDepth +
    (isSecondary ? 0.10 : 0),
    FOUNDATION_MIN_Z,
    FOUNDATION_MAX_Z,
  );

  // Do not project here. The shader consumes all three coordinates.
  const point = output || [0, 0, 0];
  point[0] = x; point[1] = y; point[2] = z;
  return scaleFoundationStreamFormation(point, motion.formationSize, output);
}

/*
 * Updates the live structural XYZ buffer.
 * WebGL uploads remain the coordinator's responsibility.
 */
export function updateFoundationAnimation(
  state,
  targetTime = state.time + state.foundationPhaseOffset,
) {
  if (!state.stageTargets?.[1]) {
    return;
  }

  const scratch = [0, 0, 0];
  for (let i = 0; i < state.particleCount; i += 1) {
    const offset = i * 3;
    const point = getFoundationPoint(
      state,
      i,
      targetTime,
      scratch,
    );

    state.positionData[offset] = point[0];
    state.positionData[offset + 1] = point[1];
    state.positionData[offset + 2] = point[2];
  }
}

/*
 * Builds a frozen XYZ Foundation target for an opening or stage transition.
 * The caller supplies the destination to avoid allocating a new buffer.
 */
export function buildFoundationTarget(
  state,
  destination,
  targetTime = state.time + state.foundationPhaseOffset,
) {
  const expectedLength = state.particleCount * 3;

  if (
    !(destination instanceof Float32Array) ||
    destination.length !== expectedLength
  ) {
    throw new RangeError(
      `Foundation target must contain exactly ${expectedLength} XYZ values.`,
    );
  }

  const scratch = [0, 0, 0];
  for (let i = 0; i < state.particleCount; i += 1) {
    const offset = i * 3;
    const point = getFoundationPoint(
      state,
      i,
      targetTime,
      scratch,
    );

    destination[offset] = point[0];
    destination[offset + 1] = point[1];
    destination[offset + 2] = point[2];
  }

  return destination;
}

/*
 * Preserves the original separate helper-wave equations.
 * Used by particleHelpers.js to sample the Foundation without copying
 * the structural particle's seeded geometry.
 */
export function getHelperWavePoint(
  state,
  u,
  time,
  secondary,
) {
    const motion = getStreamMotion(secondary ? "secondary" : "main");

  const waveSize = secondary
    ? (FOUNDATION_SECONDARY_WAVE_SIZE * motion.oscillation)
    : (FOUNDATION_MAIN_WAVE_SIZE * motion.oscillation);

  const waveSpeed = secondary
    ? FOUNDATION_SECONDARY_WAVE_SPEED
    : FOUNDATION_MAIN_WAVE_SPEED;

  const wavePhase = secondary
    ? (FOUNDATION_SECONDARY_WAVE_PHASE + motion.phase)
    : (FOUNDATION_MAIN_WAVE_PHASE + motion.phase);

  const amplitude = secondary
    ? (FOUNDATION_SECONDARY_WAVE_AMPLITUDE * motion.amplitude)
    : (FOUNDATION_MAIN_WAVE_AMPLITUDE * motion.amplitude);

  const effectiveU =
    ((u + (time * motion.speed) * waveSpeed * 0.016) % 1 + 1) % 1;

  const x = lerp(
    -FOUNDATION_WIDTH * state.aspect,
    FOUNDATION_WIDTH * state.aspect,
    effectiveU,
  );

  const phase =
    wavePhase +
    (time * motion.speed) * waveSpeed;

  const primary =
    Math.sin(
      effectiveU * TAU * (0.82 * motion.sineFrequency) +
      phase,
    ) *
    amplitude *
    waveSize;

  const secondaryDetail =
    Math.sin(
      effectiveU * TAU * (1.75 * motion.sineFrequency) -
      phase * 1.7 +
      (time * motion.speed) * waveSpeed * 0.61,
    ) *
    (secondary ? 0.032 : 0.075) *
    waveSize;

  const fine =
    Math.sin(
      effectiveU * TAU * (4.2 * motion.sineFrequency) +
      phase * 2.2 -
      (time * motion.speed) * (secondary ? 0.30 : 0.22),
    ) *
    (secondary ? 0.014 : 0.026);

  const y =
    primary +
    secondaryDetail +
    fine +
    (secondary
      ? FOUNDATION_SECONDARY_VERTICAL_OFFSET
      : 0);

  const depth =
    Math.sin(
      effectiveU * TAU * (0.66 * motion.sineFrequency) +
      phase,
    ) *
    (secondary ? 0.42 : 0.62) *
    waveSize;

  const depthDetail =
    Math.cos(
      effectiveU * TAU * (1.35 * motion.cosineFrequency) -
      phase * 0.8 -
      (time * motion.speed) * (secondary ? 0.31 : 0.24),
    ) *
    (secondary ? 0.15 : 0.23);

  const z = clamp(
    depth +
    depthDetail +
    (secondary ? 0.10 : 0),
    FOUNDATION_MIN_Z,
    FOUNDATION_MAX_Z,
  );

  // Return unprojected XYZ for the forthcoming 3D helper renderer.
  return scaleFoundationStreamFormation(
    [x, y, z],
    motion.formationSize
  );
}

export function validateFoundationState(state) {
  if (
    !state ||
    !Number.isInteger(state.particleCount) ||
    state.particleCount < 1
  ) {
    throw new TypeError(
      "particleFoundation.js requires a valid particleCount.",
    );
  }

  const expectedLength = state.particleCount * 3;

  if (
    !(state.positionData instanceof Float32Array) ||
    state.positionData.length !== expectedLength
  ) {
    throw new RangeError(
      "Foundation positionData must contain particleCount * 3 XYZ values.",
    );
  }

  if (
    !(state.seedData instanceof Float32Array) ||
    state.seedData.length !== state.particleCount * 4
  ) {
    throw new RangeError(
      "Foundation seedData must contain particleCount * 4 values.",
    );
  }

  return true;
}

/* ============================================================
   FOUNDATION_STREAM_FORMATION_SIZE_V2

   Independent primary and secondary stream resizing.

   Formation size is applied after all original
   movement calculations have executed.

   Neutral size 1.0 preserves original coordinates.

   Particle point size, particle count, WebGL shaders,
   XMB wave, and scene morphing remain unchanged.
   ============================================================ */

function scaleFoundationStreamFormation(
  point,
  factor,
  output
) {
  if (
    factor === 1 ||
    !Number.isFinite(factor)
  ) {
    return point;
  }

  const destination = output || [0, 0, 0];
  destination[0] = point[0] * factor;
  destination[1] = point[1] * factor;
  destination[2] = point[2] * factor;
  return destination;
}
