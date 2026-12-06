
/*
 * particleTransitions.js
 *
 * Controls story navigation and particle transitions.
 *
 * - Home → Chaos entrance
 * - Chaos → Foundation construction
 * - Foundation → Chaos reversal
 * - Normal story-stage morphing
 * - Foundation phase continuity
 *
 * Uses centralized state and XYZ buffers.
 * WebGL rendering and buffer uploads belong to particleSystem.js.
 */

import {
  STORY_PROGRESS as STORY_ANCHORS,
  getSceneAtProgress,
} from "../../scenes/sceneRegistry";

// Preserve the public export consumed by particleSystem.js.
export { STORY_PROGRESS as STORY_ANCHORS } from "../../scenes/sceneRegistry";

import {
  snapshotOpeningStart,
} from "./particleState";

import {
  buildChaosTarget,
  getVortexPoint,
  updateChaosAnimation,
} from "./particleChaos";

import {
  buildFoundationTarget,
  getFoundationPoint,
  updateFoundationAnimation,
} from "./particleFoundation";

import { buildAwakeningTarget } from "./particleAwakening";

const TAU = Math.PI * 2;

// STORY_ANCHORS and STAGE_PROGRESS now come from the canonical registry.
// Chaos remains a special entrance, not an extra particle target.

export const CHAOS_ENTRANCE_DURATION = 3.20;
export const CHAOS_TO_FOUNDATION_DURATION = 1.90;
export const FOUNDATION_TO_CHAOS_DURATION = 1.55;
export const STAGE_TRANSITION_DURATION = 1.25;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeInOutCubic(value) {
  const t = clamp(value, 0, 1);

  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Retain the existing eased shape, but give navigation handoffs a small
// nonzero starting velocity instead of holding an apparently frozen pose.
function flowEase(value) {
  const t = clamp(value, 0, 1);
  return 0.70 * easeInOutCubic(t) + 0.30 * t;
}

// A stage transition uses two rounds of smoothstep: CPU easing and the
// structural vertex shader. Before interrupting one, capture what the GPU
// was actually drawing so the next navigation has no one-frame reset.
function snapshotVisibleStagePosition(state) {
  if (!state.stageTransitionActive) return;
  const t = clamp(state.morph, 0, 1);
  const shaderT = t * t * (3 - 2 * t);
  for (let i = 0; i < state.positionData.length; i += 1) {
    state.positionData[i] +=
      (state.targetData[i] - state.positionData[i]) * shaderT;
  }
}

/*
 * Interpolates complete XYZ buffers.
 * Reuses existing arrays rather than allocating each frame.
 */
function interpolateXYZ(start, target, destination, amount) {
  for (let i = 0; i < destination.length; i += 1) {
    destination[i] =
      start[i] + (target[i] - start[i]) * amount;
  }
}

/* ============================================================
   OPENING TRANSITIONS
============================================================ */

export function startOpeningTransition(state, type, duration) {
  // Preserve the exact visible positions even when navigation interrupts
  // a shader-driven stage morph. The next handoff owns its own motion.
  snapshotVisibleStagePosition(state);
  snapshotOpeningStart(state);

  const sourceKind = state.stageTransitionActive || state.openingTransitionActive
    ? null
    : (type === "entry-to-chaos" || type === "chaos-to-foundation") &&
        state.openingState === "awakening"
      ? "awakening"
      : type === "to-awakening" && state.openingState === "chaos" &&
          state.currentStageIndex === 0
        ? "chaos"
        : type === "to-awakening" && state.openingState === "foundation" &&
          state.currentStageIndex === 1
          ? "foundation"
          : type === "chaos-to-foundation" && state.openingState === "chaos"
            ? "chaos"
            : type === "foundation-to-chaos" && state.currentStageIndex === 1
              ? "foundation"
              : null;
  state.openingTransitionSourceKind = sourceKind;
  state.stageTransitionActive = false;

  state.openingTransitionType = type;
  state.openingTransitionStartTime = state.time;
  state.openingTransitionDuration = Math.max(0.1, duration);
  // Cache the source's phase ONCE; only its current live position needs
  // sampling per frame, avoiding twice the source computations every tick.
  if (sourceKind) {
    const reference = state.openingTransitionSourceReferenceData ||
      (state.openingTransitionSourceReferenceData =
        new Float32Array(state.positionData.length));
    if (sourceKind === "chaos") buildChaosTarget(state, reference, state.time);
    else if (sourceKind === "awakening") buildAwakeningTarget(state, reference, state.time);
    else buildFoundationTarget(state, reference, state.time + state.foundationPhaseOffset);
  }
  state.openingTransitionActive = true;
  state.currentOpeningProgress = 0;
  state.morph = 0;

  switch (type) {
    case "to-awakening":
      buildAwakeningTarget(state, state.openingTransitionTargetData, state.time);
      state.openingState = "stage-handoff";
      break;

    case "entry-to-chaos":
    case "foundation-to-chaos":
      // Initialize the target buffer. Every frame refreshes it to the
      // live vortex phase, so it never waits frozen before spinning.
      buildChaosTarget(
        state,
        state.openingTransitionTargetData,
        state.time,
      );

      state.openingState =
        type === "entry-to-chaos" ? "entry" : "foundation";
      break;

    case "chaos-to-foundation":
      state.foundationTransitionTargetTime =
        state.time + state.foundationPhaseOffset;

      buildFoundationTarget(
        state,
        state.openingTransitionTargetData,
        state.foundationTransitionTargetTime,
      );

      state.openingState = "chaos";
      break;

    default:
      state.openingTransitionActive = false;
      state.openingTransitionType = null;

      throw new Error(
        `particleTransitions.js: Unknown opening transition "${type}".`,
      );
  }
}

/*
 * The two authored formations keep moving THROUGH the handoff.
 * Snapshot plus live displacement preserves exactly the visible starting
 * pose even when a previous morph was interrupted. The destination is
 * sampled at the current clock time, so the handoff ends without a snap.
 */
function updateChaosToFoundationTransition(state, progress) {
  const start = state.openingTransitionStartData;
  const positions = state.positionData;
  const seeds = state.seedData;
  const reference = state.openingTransitionSourceReferenceData;
  const foundationTime = state.time + state.foundationPhaseOffset;

  const chaosPoint = [0, 0, 0];
  for (let i = 0; i < state.particleCount; i += 1) {
    const offset = i * 3;
    const seedOffset = i * 4;
    const target = getFoundationPoint(state, i, foundationTime);
    let sx = start[offset];
    let sy = start[offset + 1];
    let sz = start[offset + 2];

    if (state.openingTransitionSourceKind === "chaos") {
      const now = getVortexPoint(state, i, state.time, chaosPoint);
      sx += now[0] - reference[offset];
      sy += now[1] - reference[offset + 1];
      sz += now[2] - reference[offset + 2];
    } else if (state.openingTransitionSourceKind === "awakening") {
      const live = state.awakeningLiveData;
      sx += live[offset] - reference[offset];
      sy += live[offset + 1] - reference[offset + 1];
      sz += live[offset + 2] - reference[offset + 2];
    }

    const flowAngle = seeds[seedOffset] * TAU + seeds[seedOffset + 1] * 1.7;
    const flowAmount = Math.sin(progress * Math.PI) *
      (0.018 + seeds[seedOffset + 1] * 0.035);

    positions[offset] = sx + (target[0] - sx) * progress +
      Math.cos(flowAngle) * flowAmount;
    positions[offset + 1] = sy + (target[1] - sy) * progress +
      Math.sin(flowAngle) * flowAmount;
    positions[offset + 2] = sz + (target[2] - sz) * progress;
  }
}

function updateToChaosTransition(state, progress) {
  const start = state.openingTransitionStartData;
  const positions = state.positionData;
  const reference = state.openingTransitionSourceReferenceData;
  const foundationSource = state.openingTransitionSourceKind === "foundation";
  const nowTime = state.time + state.foundationPhaseOffset;

  const chaosPoint = [0, 0, 0];
  for (let i = 0; i < state.particleCount; i += 1) {
    const offset = i * 3;
    let sx = start[offset];
    let sy = start[offset + 1];
    let sz = start[offset + 2];
    if (foundationSource) {
      const now = getFoundationPoint(state, i, nowTime);
      sx += now[0] - reference[offset];
      sy += now[1] - reference[offset + 1];
      sz += now[2] - reference[offset + 2];
    } else if (state.openingTransitionSourceKind === "awakening") {
      const live = state.awakeningLiveData ||
        (state.awakeningLiveData = new Float32Array(state.positionData.length));
      // Built once per frame by updateOpeningTransition, not in this loop.
      sx += live[offset] - reference[offset];
      sy += live[offset + 1] - reference[offset + 1];
      sz += live[offset + 2] - reference[offset + 2];
    }
    const target = getVortexPoint(state, i, state.time, chaosPoint);
    positions[offset] = sx + (target[0] - sx) * progress;
    positions[offset + 1] = sy + (target[1] - sy) * progress;
    positions[offset + 2] = sz + (target[2] - sz) * progress;
  }
}

function updateToAwakeningTransition(state, progress) {
  const start = state.openingTransitionStartData;
  const positions = state.positionData;
  const dest = state.openingTransitionTargetData;
  const ref = state.openingTransitionSourceReferenceData;
  const sourceKind = state.openingTransitionSourceKind;
  // Target shape and source shape BOTH keep animating during the morph.
  buildAwakeningTarget(state, dest, state.time);
  const chaosPoint = [0, 0, 0];
  for (let i = 0; i < state.particleCount; i += 1) {
    const p = i * 3;
    let dx = 0, dy = 0, dz = 0;
    if (sourceKind === "chaos") {
      const live = getVortexPoint(state, i, state.time, chaosPoint);
      dx = live[0] - ref[p];
      dy = live[1] - ref[p + 1];
      dz = live[2] - ref[p + 2];
    } else if (sourceKind === "foundation") {
      const live = getFoundationPoint(state, i, state.time + state.foundationPhaseOffset);
      dx = live[0] - ref[p];
      dy = live[1] - ref[p + 1];
      dz = live[2] - ref[p + 2];
    }
    positions[p] = start[p] + dx * (1 - progress) + (dest[p] - start[p]) * progress;
    positions[p + 1] = start[p + 1] + dy * (1 - progress) + (dest[p + 1] - start[p + 1]) * progress;
    positions[p + 2] = start[p + 2] + dz * (1 - progress) + (dest[p + 2] - start[p + 2]) * progress;
  }
}

/*
 * Advances the active opening transition.
 *
 * Returns the original sinusoidal burst value used for
 * particle size and energy during construction.
 */
export function updateOpeningTransition(state) {
  if (!state.openingTransitionActive) return 0;

  const elapsed = Math.max(
    0,
    state.time - state.openingTransitionStartTime,
  );

  const rawProgress = clamp(
    elapsed / state.openingTransitionDuration,
    0,
    1,
  );

  const progress = flowEase(rawProgress);

  // Helper visibility uses raw progress, not eased progress.
  state.currentOpeningProgress = rawProgress;

  if (state.openingTransitionType === "chaos-to-foundation") {
    if (state.openingTransitionSourceKind === "awakening") {
      const live = state.awakeningLiveData ||
        (state.awakeningLiveData = new Float32Array(state.positionData.length));
      buildAwakeningTarget(state, live, state.time);
    }
    updateChaosToFoundationTransition(state, progress);
  } else if (state.openingTransitionType === "foundation-to-chaos") {
    updateToChaosTransition(state, progress);
  } else if (state.openingTransitionType === "to-awakening") {
    updateToAwakeningTransition(state, progress);
  } else {
    // Opening -> Chaos uses the live source and destination, avoiding a
    // frozen intermediate sculpture during the handoff.
    if (state.openingTransitionSourceKind === "awakening") {
      const live = state.awakeningLiveData ||
        (state.awakeningLiveData = new Float32Array(state.positionData.length));
      buildAwakeningTarget(state, live, state.time);
      updateToChaosTransition(state, progress);
    } else {
      buildChaosTarget(state, state.openingTransitionTargetData, state.time);
      interpolateXYZ(
        state.openingTransitionStartData,
        state.openingTransitionTargetData,
        state.positionData,
        progress,
      );
    }
  }

  if (rawProgress >= 1) {
    finishOpeningTransition(state);
    return 0;
  }

  return Math.sin(rawProgress * Math.PI);
}

/*
 * Finalizes the opening transition and restores ownership
 * to the appropriate live animation.
 */
export function finishOpeningTransition(state) {
  const type = state.openingTransitionType;

  state.openingTransitionActive = false;
  state.openingTransitionType = null;
  state.openingTransitionSourceKind = null;
  state.currentOpeningProgress = 1;
  state.morph = 0;

  if (type === "to-awakening") {
    state.openingState = "awakening";
    state.currentStageIndex = 0;
    state.targetStageIndex = 0;
    state.targetData.set(state.positionData);
    return;
  }

  if (
    type === "entry-to-chaos" ||
    type === "foundation-to-chaos"
  ) {
    state.openingState = "chaos";
    state.currentStageIndex = 0;
    state.targetStageIndex = 0;

    updateChaosAnimation(state);
    return;
  }

  if (type === "chaos-to-foundation") {
    state.openingState = "foundation";
    state.currentStageIndex = 1;
    state.targetStageIndex = 1;

    // The target already uses the live Foundation clock/phase; no
    // artificial phase reset is needed when its animation takes ownership.
    updateFoundationAnimation(state);
  }
}

/* ============================================================
   NORMAL STORY-STAGE TRANSITIONS
============================================================ */

/*
 * Starts the shader-controlled morph between story stages.
 *
 * The source stays in positionData.
 * The destination goes into targetData.
 * The shader uses state.morph to blend between them.
 */
export function startStageTransition(state, targetIndex) {
  const target = state.stageTargets[targetIndex];

  if (!target) return false;

  const interruptedMorph = state.stageTransitionActive;
  const interruptedOpening = state.openingTransitionActive;
  if (targetIndex === state.currentStageIndex &&
      !interruptedMorph && !interruptedOpening) {
    state.targetStageIndex = targetIndex;
    state.morph = 0;
    return false;
  }

  snapshotVisibleStagePosition(state);
  if (interruptedOpening) {
    state.openingTransitionActive = false;
    state.openingTransitionType = null;
    state.openingTransitionSourceKind = null;
    state.openingState = "stage-handoff";
  }
  // Hold the captured, visibly blended source if another transition was
  // interrupted. Otherwise live Chaos/Foundation updates would overwrite it.
  state.stageTransitionFreezeSource = interruptedMorph || interruptedOpening;
  state.stageTransitionFrom = state.currentStageIndex;
  state.stageTransitionTo = targetIndex;
  state.targetStageIndex = targetIndex;
  state.stageTransitionStartTime = state.time;
  state.stageTransitionActive = true;
  state.morph = 0;

  if (targetIndex === 1) {
    // Returning to Foundation starts at the current LIVE wave phase.
    state.foundationTransitionTargetTime =
      state.time + state.foundationPhaseOffset;

    buildFoundationTarget(
      state,
      state.targetData,
      state.foundationTransitionTargetTime,
    );
  } else {
    state.targetData.set(target);
  }

  return true;
}

export function completeStageTransition(state) {
  const completedStage = state.stageTransitionTo;
  const target = state.stageTargets[completedStage];

  if (!target) {
    state.stageTransitionActive = false;
    state.morph = 0;
    return;
  }

  state.currentStageIndex = completedStage;
  state.targetStageIndex = completedStage;
  state.stageTransitionActive = false;
  state.stageTransitionFreezeSource = false;
  state.morph = 0;

  if (completedStage === 1) {
    // Both GPU morph target and CPU live wave use the same continuing phase.
    updateFoundationAnimation(state);
  } else {
    state.positionData.set(target);
  }
}

/*
 * Preserves the original 1.25-second stage morph.
 *
 * Does not interpolate positionData on the CPU:
 * the structural shader already handles this morph.
 */
export function updateStageTransition(state) {
  if (!state.stageTransitionActive) return 0;

  const elapsed = Math.max(
    0,
    state.time - state.stageTransitionStartTime,
  );

  const rawProgress = clamp(
    elapsed / STAGE_TRANSITION_DURATION,
    0,
    1,
  );

  if (state.stageTransitionTo === 1) {
    // Do not freeze the wave for 1.25 seconds. Refresh its destination on
    // every frame so Foundation is animated BEFORE the morph finishes.
    state.foundationTransitionTargetTime = state.time + state.foundationPhaseOffset;
    buildFoundationTarget(state, state.targetData, state.foundationTransitionTargetTime);
    // Shader smoothstep provides easing already; do not ease a second time.
    state.morph = rawProgress;
  } else {
    state.morph = easeInOutCubic(rawProgress);
  }

  if (rawProgress >= 1) {
    completeStageTransition(state);
  }

  return 0;
}

/* ============================================================
   EXACT STORY NAVIGATION
============================================================ */

/*
 * Uses the exact anchor values from StoryShell.
 * Preserves forward/backward navigation and the special
 * opening choreography before the Database stage.
 */
export function setStoryProgress(state, progress) {
  if (!state.stageTargets.length) return;

  const safeProgress = clamp(Number(progress) || 0, 0, 1);
  state.storyProgress = safeProgress;

  if (safeProgress === state.activeAnchorProgress) return;

  const previous = state.activeAnchorProgress;
  state.activeAnchorProgress = safeProgress;

  // HOME: morph the CURRENT visible pose into a live sculptural formation.
  // Do not scatter/reset particle buffers when returning from later scenes.
  if (safeProgress === STORY_ANCHORS.HOME) {
    startOpeningTransition(state, "to-awakening", 1.5);
    state.targetStageIndex = 0;
    return;
  }

  // CHAOS: either continue the entrance or reverse Foundation.
  if (safeProgress === STORY_ANCHORS.CHAOS) {
    // Do not reset the current stage BEFORE snapshotting the visible pose.
    // That previously lost both the moving source and interrupted morph.
    const alreadyChaos = state.openingState === "chaos" &&
      state.currentStageIndex === 0 &&
      !state.stageTransitionActive && !state.openingTransitionActive;
    if (alreadyChaos) return;

    startOpeningTransition(
      state,
      previous < safeProgress ? "entry-to-chaos" : "foundation-to-chaos",
      previous < safeProgress ? CHAOS_ENTRANCE_DURATION : FOUNDATION_TO_CHAOS_DURATION,
    );
    state.targetStageIndex = 0;
    return;
  }

  // FOUNDATION: use the original particle construction.
  if (safeProgress === STORY_ANCHORS.FOUNDATION) {
    // Preserve the in-flight shader blend until the destination captures it.
    if (
      previous < safeProgress &&
      state.currentStageIndex === 0
    ) {
      state.targetStageIndex = 1;

      startOpeningTransition(
        state,
        "chaos-to-foundation",
        CHAOS_TO_FOUNDATION_DURATION,
      );

      return;
    }

    // Returning from a later stage.
    if (previous > safeProgress) {
      startStageTransition(state, 1);
      return;
    }

    state.currentStageIndex = 1;
    state.targetStageIndex = 1;
    state.stageTransitionActive = false;
    state.openingState = "foundation";
    return;
  }

  // Presentation order must not reindex the retained artwork buffers.
  const targetIndex = getSceneAtProgress(safeProgress).particleTargetIndex;

  startStageTransition(state, targetIndex);
}
