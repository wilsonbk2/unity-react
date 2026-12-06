/*
 * particleState.js
 *
 * Central state and buffer allocation for the structural particle system.
 * Owns runtime values, story state, opening-transition snapshots, and
 * particle initialization. Animation, helper effects, and WebGL rendering
 * remain in their respective modules.
 */

const DEFAULT_PARTICLE_COUNT = 18000;

export function createParticleState({
  particleCount = DEFAULT_PARTICLE_COUNT,
  pointSize = 1.8,
  pixelRatio = 1,
  opacity = 0.9,
  color = [0.0275, 0.3686, 0.6667],
  accentColor = [0.9569, 0.4667, 0.2078],
  energy = 0.5,
  pointerStrength = 1,
} = {}) {
  if (
    !Number.isInteger(particleCount) ||
    particleCount < 1
  ) {
    throw new RangeError(
      "particleState.js requires a positive integer particleCount.",
    );
  }

  const xyzLength = particleCount * 3;

  return {
    particleCount,

    // Structural particle buffers: three coordinates per particle.
    positionData: new Float32Array(xyzLength),
    targetData: new Float32Array(xyzLength),
    seedData: new Float32Array(particleCount * 4),

    // Frozen source and destination for opening choreography.
    openingTransitionStartData:
      new Float32Array(xyzLength),

    openingTransitionTargetData:
      new Float32Array(xyzLength),

    // Runtime controls.
    time: 0,
    storyProgress: 0,
    activeAnchorProgress: 0,
    morph: 0,
    energy,
    pointer: [0, 0],
    pointerStrength,
    aspect: 1,
    pointSize,
    pixelRatio,
    opacity,
    color: [...color],
    accentColor: [...accentColor],

    // Story stages.
    stageTargets: [],
    currentStageIndex: 0,
    targetStageIndex: 0,

    // Opening choreography.
    openingState: "entry",
    openingTransitionActive: false,
    openingTransitionType: null,
    openingTransitionStartTime: 0,
    openingTransitionDuration: 0,
    currentOpeningProgress: 0,

    // Keeps the Foundation handoff phase continuous.
    foundationTransitionTargetTime: 0,
    foundationPhaseOffset: 0,

    // Normal story-stage transitions.
    stageTransitionActive: false,
    stageTransitionStartTime: 0,
    stageTransitionFrom: 0,
    stageTransitionTo: 0,
  };
}

export function generateParticleSeeds(state) {
  for (let i = 0; i < state.particleCount; i += 1) {
    const offset = i * 4;

    state.seedData[offset] = Math.random();
    state.seedData[offset + 1] = Math.random();
    state.seedData[offset + 2] = Math.random();
    state.seedData[offset + 3] = Math.random();
  }

  return state.seedData;
}

/*
 * Preserves the original opening spawn distribution.
 * Z starts at zero; the 3D choreography supplies depth afterward.
 */
export function generateInitialScatter(state) {
  for (let i = 0; i < state.particleCount; i += 1) {
    const positionOffset = i * 3;
    const seedOffset = i * 4;

    const x =
      (state.seedData[seedOffset] - 0.5) * 3.4;

    const y =
      1.72 +
      state.seedData[seedOffset + 1] * 1.35;

    state.positionData[positionOffset] = x;
    state.positionData[positionOffset + 1] = y;
    state.positionData[positionOffset + 2] = 0;

    state.targetData[positionOffset] = x;
    state.targetData[positionOffset + 1] = y;
    state.targetData[positionOffset + 2] = 0;
  }

  return state.positionData;
}

export function snapshotOpeningStart(state) {
  state.openingTransitionStartData.set(
    state.positionData,
  );

  return state.openingTransitionStartData;
}

export function resetParticleState(state) {
  state.positionData.fill(0);
  state.targetData.fill(0);
  state.openingTransitionStartData.fill(0);
  state.openingTransitionTargetData.fill(0);

  state.time = 0;
  state.storyProgress = 0;
  state.activeAnchorProgress = 0;
  state.morph = 0;
  state.pointer[0] = 0;
  state.pointer[1] = 0;

  state.stageTargets = [];
  state.currentStageIndex = 0;
  state.targetStageIndex = 0;

  state.openingState = "entry";
  state.openingTransitionActive = false;
  state.openingTransitionType = null;
  state.openingTransitionStartTime = 0;
  state.openingTransitionDuration = 0;
  state.currentOpeningProgress = 0;

  state.foundationTransitionTargetTime = 0;
  state.foundationPhaseOffset = 0;

  state.stageTransitionActive = false;
  state.stageTransitionStartTime = 0;
  state.stageTransitionFrom = 0;
  state.stageTransitionTo = 0;

  return state;
}

export function validateParticleState(state) {
  if (
    !state ||
    !Number.isInteger(state.particleCount) ||
    state.particleCount < 1
  ) {
    throw new TypeError(
      "particleState.js requires a valid particle state.",
    );
  }

  const xyzLength = state.particleCount * 3;
  const seedLength = state.particleCount * 4;

  for (const name of [
    "positionData",
    "targetData",
    "openingTransitionStartData",
    "openingTransitionTargetData",
  ]) {
    const buffer = state[name];

    if (
      !(buffer instanceof Float32Array) ||
      buffer.length !== xyzLength
    ) {
      throw new RangeError(
        `particleState.js: ${name} must contain ${xyzLength} XYZ values.`,
      );
    }
  }

  if (
    !(state.seedData instanceof Float32Array) ||
    state.seedData.length !== seedLength
  ) {
    throw new RangeError(
      `particleState.js: seedData must contain ${seedLength} values.`,
    );
  }

  return true;
}