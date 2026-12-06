import { DatabaseOrbit } from './particles/databaseOrbit.js';
import { createNeuralPathTexture } from './particles/neuralPaths.js';
import { createNeuralEnergy } from './particles/neuralEnergy.js';
import { createDatabaseField } from './particles/databaseNetwork.js';
import { NeuralSignals } from './particles/neuralSignals.js';
import { createDatabaseFilaments } from './particles/databaseFilaments.js';
import { ETLSwivel } from './particles/etlSwivel.js';
import { createPresentationFilaments } from './particles/presentationFilaments.js';
import { createETLFilaments } from './particles/etlFilaments.js';
import { buildETLWeaveTarget } from './particles/etlWeave.js';
import { particleThemeColors } from '../presentation/scenePalettes.js';
import { chaosArrivalPose, chaosPointerPose } from './chaos/chaosPerspective.js';
import { NativeParticleMotion, authoredAppearance } from './particles/nativeParticleMotion.js';
import { createChaosCoreEnergy } from './chaos/chaosCoreEnergy.js';
import { createChaosStarField } from './chaos/chaosStarField.js';
import { OPENING_POSE } from '../scenes/openingArt.js';

/*
 * particleSystem.js
 *
 * Central WebGL2 coordinator for the Unity particle experience.
 *
 * Phase 4:
 * - Live per-scene particle appearance
 * - Primary and secondary colors
 * - Brightness, glow, size, opacity
 * - Mouse interaction strength
 * - Full-formation particle density control
 *
 * Preserves:
 * - Chaos animation
 * - Foundation animation
 * - Opening transitions
 * - Story morphing
 * - Click scatter
 * - Independent dust and sparkles
 * - GPU resource cleanup
 */

import {
  getSceneParticleAppearance,
  subscribeParticleAppearance,
  hexToParticleRgb,
} from "./particles/particleAppearance";

import {
  foundationSpatialForScene,
  foundationRotationMatrix,
} from "./spatial/foundationSpatial";

import { addSpatialOffsets } from "../scene-runtime/SceneChoreography";
import { openingHandoffWeight, interpolateOpeningSpatial } from "./spatial/openingSpatialHandoff";

import {
  getSceneAtProgress,
} from "../scenes/scenePresets";

import {
  particleVertexShaderWebGL2,
  particleFragmentShaderWebGL2,
  PARTICLE_UNIFORMS,
} from "./shaders";

import {
  createParticleState,
  generateParticleSeeds,
  generateInitialScatter,
  validateParticleState,
} from "./particles/particleState";

import {
  updateChaosAnimation,
} from "./particles/particleChaos";

import {
  updateFoundationAnimation,
} from "./particles/particleFoundation";

import {
  initializeAwakening,
  buildAwakeningTarget,
} from "./particles/particleAwakening";

import {
  STORY_ANCHORS,
  CHAOS_ENTRANCE_DURATION,
  startOpeningTransition,
  updateOpeningTransition,
  updateStageTransition,
  STAGE_TRANSITION_DURATION,
  setStoryProgress,
} from "./particles/particleTransitions";

import {
  createParticleHelperState,
  createParticleHelperResources,
  updateFoundationHelpers,
  renderFoundationHelpers,
  destroyParticleHelpers,
} from "./particles/particleHelpers";

/* ============================================================
   UTILITIES
============================================================ */

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

function runModule(moduleName, operation, callback) {
  try {
    return callback();
  } catch (error) {
    throw new Error(
      `ParticleSystem → ${moduleName}.${operation}: ${error.message}`,
      { cause: error }
    );
  }
}

function normalizeStageTarget(target, particleCount) {
  if (!(target instanceof Float32Array)) {
    throw new TypeError(
      "Every stage target must be a Float32Array."
    );
  }

  if (target.length === particleCount * 3) {
    return target;
  }

  if (target.length !== particleCount * 2) {
    throw new RangeError(
      `Stage target requires ${particleCount * 2} XY ` +
      `or ${particleCount * 3} XYZ values.`
    );
  }

  const xyz = new Float32Array(
    particleCount * 3
  );

  for (let i = 0; i < particleCount; i++) {
    const xy = i * 2;
    const offset = i * 3;

    xyz[offset] = target[xy];
    xyz[offset + 1] = target[xy + 1];
    xyz[offset + 2] = 0;
  }

  return xyz;
}

function getLocations(
  renderer,
  program,
  names,
  attribute = false
) {
  return Object.fromEntries(
    Object.entries(names).map(([key, name]) => [
      key,
      attribute
        ? renderer.getAttributeLocation(program, name)
        : renderer.getUniformLocation(program, name),
    ])
  );
}

/* ============================================================
   PARTICLE DENSITY INDEX GENERATION
============================================================ */

/*
 * The original particle buffers are ordered according
 * to the geometry generation process.
 *
 * Drawing the first N particles can therefore produce
 * an incomplete shape.
 *
 * Instead, construct a low-discrepancy index ordering.
 *
 * The first 5,000 indices cover the entire buffer.
 * The first 20,000 indices also cover the entire buffer.
 * All 50,000 indices cover the entire buffer.
 *
 * Increasing density adds particles throughout the
 * existing shape instead of progressively revealing
 * more of the shape from one side.
 *
 * This index ordering is deterministic and stable.
 */

function reverseBits16(value) {
  let x = value & 0xffff;

  x =
    ((x & 0x5555) << 1) |
    ((x >>> 1) & 0x5555);

  x =
    ((x & 0x3333) << 2) |
    ((x >>> 2) & 0x3333);

  x =
    ((x & 0x0f0f) << 4) |
    ((x >>> 4) & 0x0f0f);

  x = ((x << 8) | (x >>> 8)) & 0xffff;

  return x;
}

function createDistributedParticleIndices(capacity) {
  if (
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 65536
  ) {
    throw new RangeError(
      "Particle capacity must be between 1 and 65,536."
    );
  }

  const indices = new Uint16Array(capacity);

  let outputIndex = 0;

  for (
    let sequence = 0;
    sequence < 65536 && outputIndex < capacity;
    sequence++
  ) {
    const index = reverseBits16(sequence);

    if (index < capacity) {
      indices[outputIndex] = index;
      outputIndex++;
    }
  }

  return indices;
}

/* ============================================================
   PARTICLE SYSTEM
============================================================ */

export class ParticleSystem {
  constructor(
    renderer,
    {
      particleCount = 30000,
      pointSize = PARTICLE_UNIFORMS.pointSize,
      pixelRatio = 1,
      opacity = PARTICLE_UNIFORMS.opacity,
      color = PARTICLE_UNIFORMS.color,
      accentColor = PARTICLE_UNIFORMS.accentColor,
      energy = PARTICLE_UNIFORMS.energy,
      pointerStrength = PARTICLE_UNIFORMS.pointerStrength,
    } = {}
  ) {
    this.renderer = renderer;
    this.gl = renderer.gl;
    this.chaosStars = null;
    this.chaosStarsEnabled = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('chaosStars') !== 'off';

    /* ==========================================================
       PARTICLE STATE
    ========================================================== */

    this.state = createParticleState({
      particleCount,
      pointSize,
      pixelRatio,
      opacity,
      color,
      accentColor,
      energy,
      pointerStrength,
    });

    runModule("particleState", "validate", () =>
      validateParticleState(this.state)
    );

    this.state.chaosExplosionsEnabled = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('chaosEjecta') !== 'off';
    generateParticleSeeds(this.state);
    generateInitialScatter(this.state);

    /*
     * Preserve access to original ParticleSystem
     * properties without duplicating state.
     */

    for (const key of Object.keys(this.state)) {
      Object.defineProperty(this, key, {
        configurable: true,

        get: () => this.state[key],

        set: (value) => {
          this.state[key] = value;
        },
      });
    }

    /* ==========================================================
       STRUCTURAL SHADER PROGRAM
    ========================================================== */

    this.program = renderer.createProgram(
      particleVertexShaderWebGL2,
      particleFragmentShaderWebGL2
    );

    this.attributes = getLocations(
      renderer,
      this.program,
      {
        position: "aPosition",
        target: "aTarget",
        seed: "aSeed",
        presence: "aPresence",
        sizeSeed: "aSizeSeed",
        neuralData: "aNeuralData",
        neuralTangent: "aNeuralTangent",
      },
      true
    );

    this.uniforms = getLocations(
      renderer,
      this.program,
      {
        morph: "uMorph",
        time: "uTime",
        bootEntrance: "uBootEntrance",
        bootViewport: "uBootViewport",
        aspect: "uAspect",
        pointSize: "uPointSize",
        pixelRatio: "uPixelRatio",
        energy: "uEnergy",
        pointer: "uPointer",
        pointerStrength: "uPointerStrength",
        openingAccent: "uOpeningAccent",
        starField: "uStarField",
        chaosExplosions: "uChaosExplosions",
        sculptureMode: "uSculptureMode",
        motionActive: "uMotionActive",
        flowLife: "uFlowLife",
        studyWeights: "uStudyWeights",
        etlSwivel: "uETLSwivel",
        neuralPulses: "uNeuralPulses[0]",
        neuralNodes: "uNeuralNodes[0]",
        neuralNodeAges: "uNeuralNodeAges[0]",
        neuralPaths: "uNeuralPaths",
        databaseOrbit: "uDatabaseOrbit",

        color: "uColor",
        accentColor: "uAccentColor",
        opacity: "uOpacity",
        brightness: "uBrightness",
        glow: "uGlow",

        click: "uClick",
        clickAge: "uClickAge",

        spatialPosition: "uSpatialPosition",
        spatialScale: "uSpatialScale",
        spatialRotation: "uSpatialRotation",

        cameraDistance: "uSharedCameraDistance",
        depthRange: "uSharedDepthRange",
        perspectiveStrength: "uSharedPerspectiveStrength",
      }
    );

    /* ==========================================================
       STRUCTURAL GPU BUFFERS
    ========================================================== */

    this.databaseOrbit=new DatabaseOrbit();
    this.databasePointerAllowed=true;
    this.handleDatabasePointer=(event)=>{this.databasePointerAllowed=!event.target?.closest?.("a,button,input,select,textarea,[role='button'],[role='dialog'],[data-no-particle-burst]");};
    window.addEventListener('pointermove',this.handleDatabasePointer,{passive:true});
    this.neuralPathTexture=createNeuralPathTexture(this.gl);
    this.gl.useProgram(this.program);this.gl.uniform1i(this.uniforms.neuralPaths,7);

    this.buffers = {
      position: renderer.createBuffer(
        this.state.positionData
      ),

      target: renderer.createBuffer(
        this.state.targetData
      ),

      seed: renderer.createBuffer(
        this.state.seedData
      ),
    };

    /* ==========================================================
       INDEPENDENT HELPER PARTICLES
    ========================================================== */

    this.helpers = createParticleHelperState();

    runModule("particleHelpers", "createResources", () =>
      createParticleHelperResources(
        renderer,
        this.helpers
      )
    );

    this.positionDirty = true;
    this.targetDirty = true;
    this.destroyed = false;
    // Delivery 4: transient uniforms only; never persisted to 3D editor storage.
    this.choreographyOffsets = null;
    this.spatialRotationScratch = new Float32Array(9);
    this.openingSpatialHandoff = null;


    /* ==========================================================
       PHASE 4 — PARTICLE DENSITY BUFFER
    ========================================================== */

    /*
     * Allocate ONE index buffer.
     *
     * Previously, the index buffer was accidentally
     * deleted inside render(), causing:
     *
     * INVALID_OPERATION: bufferData: no buffer
     *
     * and:
     *
     * glDrawElements:
     * Must have element array buffer bound.
     *
     * This version only deletes the index buffer
     * when destroy() is called.
     */

    const gl = this.gl;

    this.particleIndexBuffer = gl.createBuffer();

    if (!this.particleIndexBuffer) {
      throw new Error(
        "Unable to create particle density index buffer."
      );
    }

    /*
     * Generate the full distributed index ordering
     * once for the allocated particle capacity.
     */

    const densityIndices =
      createDistributedParticleIndices(
        this.state.particleCount
      );

    /*
     * Upload once to the GPU.
     *
     * A change to the density slider does not
     * require regenerating this buffer.
     */

    const previousIndexBuffer = gl.getParameter(
      gl.ELEMENT_ARRAY_BUFFER_BINDING
    );

    gl.bindBuffer(
      gl.ELEMENT_ARRAY_BUFFER,
      this.particleIndexBuffer
    );

    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      densityIndices,
      gl.STATIC_DRAW
    );

    gl.bindBuffer(
      gl.ELEMENT_ARRAY_BUFFER,
      previousIndexBuffer
    );

    /* ==========================================================
       PHASE 4 — LIVE PARTICLE APPEARANCE
    ========================================================== */

    this.particleSceneId = "home";

    this.visibleParticleCount =
      this.state.particleCount;

    this.particleBrightness = 1;
    this.particleGlow = 1;

    this.unsubscribeParticleAppearance =
      subscribeParticleAppearance(() => {
        if (!this.destroyed) {
          this.applySceneParticleAppearance();
        }
      });

    this.applySceneParticleAppearance();
    // Native motion adapter; the original renderer and idle paths remain intact.
    this.nativeMotion = new NativeParticleMotion(this, densityIndices);

    /* ==========================================================
       CLICK SCATTER INTERACTION
    ========================================================== */

    this.clickPosition = [0, 0];
    this.clickStartTime = -Infinity;

    this.handleParticlePointerDown = (event) => {
      if (
        !event.isPrimary ||
        (
          event.pointerType === "mouse" &&
          event.button !== 0
        )
      ) {
        return;
      }

      /*
       * Exclude UI interactions.
       */

      if (
        event.target?.closest?.(
          "a, button, input, textarea, select, " +
          "[role='button'], [role='link'], " +
          "[data-no-particle-burst]"
        )
      ) {
        return;
      }

      const canvas = this.gl.canvas;

      const rect =
        canvas.getBoundingClientRect();

      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }

      const x =
        (event.clientX - rect.left) /
        rect.width;

      const y =
        (event.clientY - rect.top) /
        rect.height;

      if (
        x < 0 ||
        x > 1 ||
        y < 0 ||
        y > 1
      ) {
        return;
      }

      this.clickPosition[0] =
        x * 2 - 1;

      this.clickPosition[1] =
        1 - y * 2;

      this.clickStartTime =
        this.state.time;
    };

    window.addEventListener(
      "pointerdown",
      this.handleParticlePointerDown,
      true
    );
  }

  /* ============================================================
     STAGE INITIALIZATION
  ============================================================ */

  setStageTargets(stageTargets) {
    if (
      !Array.isArray(stageTargets) ||
      !stageTargets.length
    ) {
      throw new Error(
        "ParticleSystem.setStageTargets() requires a non-empty array."
      );
    }

    const state = this.state;

    state.stageTargets = stageTargets.map(
      (target) =>
        // Retired slots stay empty so active target IDs and shader modes do not move.
        target === null ? null : normalizeStageTarget(
          target,
          state.particleCount
        )
    );

    state.currentStageIndex = 0;
    state.targetStageIndex = 0;

    state.activeAnchorProgress =
      STORY_ANCHORS.HOME;

    state.storyProgress =
      STORY_ANCHORS.HOME;

    state.stageTransitionActive = false;
    state.morph = 0;

    state.openingState = "entry";
    state.foundationPhaseOffset = 0;
    state.foundationTransitionTargetTime = 0;

    generateInitialScatter(state);

    /*
     * Preserve original entrance choreography.
     */

    runModule(
      "particleTransitions",
      "startOpeningTransition",
      () =>
        startOpeningTransition(
          state,
          "entry-to-chaos",
          CHAOS_ENTRANCE_DURATION
        )
    );

    // Opening now owns a genuinely authored procedural sculpture, independent
    // from the legacy Chaos stage. Initialize its live pose immediately.
    initializeAwakening(state);
    buildAwakeningTarget(state, state.positionData, state.time);
    state.targetData.set(state.positionData);
    state.openingState = "awakening";
    state.openingTransitionActive = false;
    state.openingTransitionType = null;
    state.currentOpeningProgress = 1;
    state.morph = 0;

    this.positionDirty = true;
    this.targetDirty = true;
    this.nativeMotion?.reset();
  }

  /* ============================================================
     STORY NAVIGATION
  ============================================================ */

  setProgress(progress) {
    if (this.nativeMotion && this.state.stageTargets.length) {
      const scene = getSceneAtProgress(progress);
      if (scene.id !== this.particleSceneId) this.nativeMotion.start(scene.id);
      return;
    }
    const nextSceneId =
      getSceneAtProgress(progress).id;

    /*
     * Update scene-specific appearance.
     */

    // Capture the *visible* spatial transform before switching scene IDs.
    // Previously the new scene's editor transform was applied at t=0 while
    // the old Opening ribbon particles were still on screen, making them jump.
    const previousSceneId = this.particleSceneId;
    const handoffFrom = nextSceneId !== previousSceneId
      ? this.getCurrentParticleSpatial()
      : null;
    if (nextSceneId !== previousSceneId) {
      this.particleSceneId = nextSceneId;
      this.applySceneParticleAppearance();
    }

    const state = this.state;

    if (!state.stageTargets.length) {
      return;
    }

    const nextProgress = clamp(
      Number(progress) || 0,
      0,
      1
    );

    if (
      nextProgress ===
      state.activeAnchorProgress
    ) {
      state.storyProgress = nextProgress;
      return;
    }

    // Keep an in-flight opening handoff intact until startStageTransition
    // snapshots it and freezes its source. Clearing it here lets live
    // Foundation animation overwrite the captured blend on the next frame.

    runModule(
      "particleTransitions",
      "setStoryProgress",
      () =>
        setStoryProgress(
          state,
          nextProgress
        )
    );

    // Reuse the authored Opening pose handoff for every chapter transition.
    // Idle poses and geometry stay unchanged; interrupted handoffs begin
    // from the pose currently on screen rather than the previous endpoint.
    if (handoffFrom && (state.openingTransitionActive || state.stageTransitionActive)) {
      this.openingSpatialHandoff = {
        from: handoffFrom,
        startTime: state.openingTransitionActive
          ? state.openingTransitionStartTime : state.stageTransitionStartTime,
        duration: state.openingTransitionActive
          ? state.openingTransitionDuration : STAGE_TRANSITION_DURATION,
      };
    } else if (nextSceneId !== previousSceneId) {
      this.openingSpatialHandoff = null;
    }

    this.positionDirty = true;
    this.targetDirty = true;
  }

  /** Returns the authored/editor pose, including the current transition blend. */
  getCurrentParticleSpatial() {
    if (this.nativeMotion?.active) return this.nativeMotion.spatial;
    // V6: Opening is authored as a cohesive hero composition. Browser
    // editor settings remain stored but do not steer Opening's 3D placement.
    // Everything else, especially Foundation, keeps its original editor pose.
    const target = this.particleSceneId === 'home'
      ? { ...foundationSpatialForScene('home'), ...OPENING_POSE }
      : foundationSpatialForScene(this.particleSceneId);
    const handoff = this.openingSpatialHandoff;
    if (!handoff || (!this.state.openingTransitionActive &&
        !this.state.stageTransitionActive)) return target;
    const weight = openingHandoffWeight(
      this.state.time - handoff.startTime, handoff.duration,
    );
    return interpolateOpeningSpatial(handoff.from, target, weight);
  }

  /* ============================================================
     LIVE PARTICLE APPEARANCE
  ============================================================ */

  applySceneParticleAppearance() {
    if (this.destroyed) return;
    if (this.nativeMotion?.active) { this.nativeMotion.refreshTarget(); return; }

    const appearance =
      this.particleSceneId === 'ecosystem' ? authoredAppearance('ecosystem',this.state.particleCount) : getSceneParticleAppearance(
        this.particleSceneId
      );

    this.setColors(
      hexToParticleRgb(
        appearance.color
      ),
      hexToParticleRgb(
        appearance.accentColor
      )
    );

    this.setPointSize(
      appearance.pointSize
    );

    this.setOpacity(
      appearance.opacity
    );

    this.setPointerStrength(
      appearance.pointerStrength
    );

    this.particleBrightness =
      appearance.brightness;

    this.particleGlow =
      appearance.glow;

    /*
     * Particle count controls density only.
     *
     * All structural geometry remains allocated.
     * Nothing gets cropped or regenerated.
     *
     * The React wrapper handles capacity growth.
     */

    if (this.particleSceneId === 'home') {
      // Opening V6 is art directed: avoid stale localStorage slider values
      // making the core current sparse or dim. All other scenes unchanged.
      this.setColors([0.38, 0.82, 1.0], [0.75, 0.61, 1.0]);
      this.setPointSize(2.45);
      this.setOpacity(0.91);
      this.setPointerStrength(0.55);
      this.particleBrightness = 1.65;
      this.particleGlow = 1.55;
      this.visibleParticleCount = this.state.particleCount;
      return;
    }
    this.visibleParticleCount = clamp(
      Math.floor(appearance.particleCount),
      0, this.state.particleCount
    );
  }

  /* ============================================================
     RUNTIME CONTROLS
  ============================================================ */

  setMorph(value) {
    this.state.morph = clamp(
      Number(value) || 0,
      0,
      1
    );
  }

  setChoreographyOffsets(offsets = null) {
    // A null/empty offset restores exact Delivery 3 rendering behavior.
    this.choreographyOffsets = offsets;
  }

  setTime(value) {
    this.state.time =
      Number(value) || 0;
  }

  setETLPointerActive(active) { this.etlPointerActive=active; }

  setPointer(x, y) {
    this.state.pointer[0] =
      Number(x) || 0;

    this.state.pointer[1] =
      Number(y) || 0;
  }

  setPointerStrength(value) {
    this.state.pointerStrength =
      Number.isFinite(value)
        ? value
        : 1;
  }

  setEnergy(value) {
    if (this.nativeMotion?.active) { this.nativeMotion.setEnergy(clamp(Number(value) || 0, 0, 1)); return; }
    this.state.energy = clamp(
      Number(value) || 0,
      0,
      1
    );
  }

  setAspect(value) {
    this.state.aspect = Math.max(
      0.1,
      Number(value) || 1
    );
  }

  setPixelRatio(value) {
    this.state.pixelRatio = Math.max(
      1,
      Number(value) || 1
    );
  }

  setPointSize(value) {
    this.state.pointSize = Math.max(
      0.1,
      Number(value) || 0.1
    );
  }

  setOpacity(value) {
    this.state.opacity = clamp(
      Number(value) || 0,
      0,
      1
    );
  }

  setColors(color, accentColor) {
    this.state.color = [...color];

    this.state.accentColor = [
      ...accentColor,
    ];
  }

  /* ============================================================
     ANIMATION COORDINATION
  ============================================================ */

  updateAnimatedPositionBuffer() {
    if (this.nativeMotion?.active) { this.nativeMotion.evaluate(this.state.time); return 0; }
    const state = this.state;
    if(this.particleSceneId === 'database' && !state.stageTransitionActive && !state.openingTransitionActive){
      // Static tissue targets: shared GPU deformation/flow keeps the graph alive.
      return 0;
    }
    if (this.particleSceneId === 'etl' && !state.stageTransitionActive && !state.openingTransitionActive) {
      if(this.lastETLTime !== state.time){
        buildETLWeaveTarget(state, state.positionData, state.time);
        this.positionDirty = true; this.lastETLTime = state.time;
      }
      return 0;
    }

    let burst = 0;

    /*
     * Opening transitions.
     */

    // Normal localhost Opening scene: keep the authored 3D structure alive.
    // This runs in the existing ParticleSystem clock and GPU buffers.
    if (state.storyProgress === STORY_ANCHORS.HOME &&
        state.openingState === "awakening" &&
        !state.openingTransitionActive &&
        !state.stageTransitionActive) {
      buildAwakeningTarget(state, state.positionData, state.time);
      this.positionDirty = true;
      return 0;
    }

    if (state.openingTransitionActive) {
      burst = runModule(
        "particleTransitions",
        "updateOpeningTransition",
        () =>
          updateOpeningTransition(state)
      );

      this.positionDirty = true;
      return burst;
    }

    /*
     * Chaos animation.
     */

    if (
      state.currentStageIndex === 0 &&
      state.openingState === "chaos" &&
      !(state.stageTransitionActive && state.stageTransitionFreezeSource)
    ) {
      runModule(
        "particleChaos",
        "updateChaosAnimation",
        () =>
          updateChaosAnimation(state)
      );

      this.positionDirty = true;
    }

    /*
     * Foundation animation.
     */

    if (state.currentStageIndex === 1 &&
        !(state.stageTransitionActive && state.stageTransitionFreezeSource)) {
      runModule(
        "particleFoundation",
        "updateFoundationAnimation",
        () =>
          updateFoundationAnimation(state)
      );

      this.positionDirty = true;
    }

    /*
     * Normal story transitions.
     */

    if (state.stageTransitionActive) {
      // The Foundation morph target is now animated every frame, so its
      // GPU destination buffer must be refreshed along with positions.
      const movingFoundationTarget = state.stageTransitionTo === 1;
      runModule(
        "particleTransitions",
        "updateStageTransition",
        () =>
          updateStageTransition(state)
      );

      this.positionDirty = true;
      if (movingFoundationTarget) this.targetDirty = true;
    }

    return burst;
  }

  /** Resolve navigation at the frozen animation time for reduced motion. */
  settleTransitions() {
    if (this.nativeMotion?.active) { this.nativeMotion.finish(); return; }
    const state = this.state;
    if (state.openingTransitionActive) {
      state.openingTransitionStartTime = state.time - state.openingTransitionDuration - 1;
      updateOpeningTransition(state);
      this.positionDirty = true;
      this.targetDirty = true;
    }
    if (state.stageTransitionActive) {
      state.stageTransitionStartTime = state.time - STAGE_TRANSITION_DURATION - 1;
      updateStageTransition(state);
      this.positionDirty = true;
      this.targetDirty = true;
    }
  }

  /* ============================================================
     STRUCTURAL BUFFER UPLOADS
  ============================================================ */

  uploadStructuralBuffers() {
    this.nativeMotion?.upload();
    const gl = this.gl;

    if (this.positionDirty) {
      this.renderer.updateBuffer(
        this.buffers.position,
        this.state.positionData,
        gl.DYNAMIC_DRAW
      );

      this.positionDirty = false;
    }

    if (this.targetDirty) {
      this.renderer.updateBuffer(
        this.buffers.target,
        this.state.targetData,
        gl.DYNAMIC_DRAW
      );

      this.targetDirty = false;
    }
  }

  /* ============================================================
     EVENLY DISTRIBUTED PARTICLE DENSITY
  ============================================================ */

  drawVisibleStructuralParticles(countOverride) {
    const gl = this.gl;

    const capacity =
      this.state.particleCount;

    const visibleCount = clamp(
      Math.floor(
        countOverride ?? this.visibleParticleCount ?? capacity
      ),
      0,
      capacity
    );

    if (visibleCount === 0) {
      return;
    }

    /*
     * The index buffer already contains
     * every structural particle in a
     * spatially distributed order.
     *
     * The requested count determines
     * how many of those indices are drawn.
     *
     * No bufferData() calls are necessary
     * during normal rendering.
     */

    const previousIndexBuffer =
      gl.getParameter(
        gl.ELEMENT_ARRAY_BUFFER_BINDING
      );

    /*
     * Bind AFTER the particle attributes.
     *
     * In WebGL2, ELEMENT_ARRAY_BUFFER binding
     * belongs to the active vertex array state.
     */

    gl.bindBuffer(
      gl.ELEMENT_ARRAY_BUFFER,
      this.particleIndexBuffer
    );

    try {
      gl.drawElements(
        gl.POINTS,
        visibleCount,
        gl.UNSIGNED_SHORT,
        0
      );
    } finally {
      gl.bindBuffer(
        gl.ELEMENT_ARRAY_BUFFER,
        previousIndexBuffer
      );
    }
  }

  /* ============================================================
     STRUCTURAL WEBGL RENDER
  ============================================================ */

  renderStructuralParticles(burst = 0) {
    const gl = this.gl;
    const state = this.state;
    const uniforms = this.uniforms;

    gl.useProgram(this.program);
    gl.uniform1f(uniforms.starField, 0);
    const p = state.storyProgress;
    const motion = this.nativeMotion;
    const weights = motion?.weights;
    gl.uniform1f(uniforms.motionActive, motion?.active ? 1 : 0);
    gl.uniform1f(uniforms.flowLife, motion?.active ? motion.frame.flowLife : 0);
    gl.uniform2fv(uniforms.databaseOrbit,this.databaseOrbit.value);
    gl.uniform2fv(uniforms.etlSwivel,this.etlSwivel?.value ?? [0,0]);
    gl.uniform4f(uniforms.studyWeights, weights?.[4] ?? 0, weights?.[3] ?? 0, weights?.[5] ?? 0, weights?.[6] ?? 0);
    if((weights?.[4]??0)>0){
      if(!this.buffers.neuralData){const data=createDatabaseField(state.particleCount);
        this.buffers.neuralData=this.renderer.createBuffer(data.meta);
        this.buffers.neuralTangent=this.renderer.createBuffer(data.tangents);
      }
      this.renderer.bindAttribute(this.buffers.neuralData,this.attributes.neuralData,4);
      this.renderer.bindAttribute(this.buffers.neuralTangent,this.attributes.neuralTangent,3);
      gl.uniform4fv(uniforms.neuralPulses,this.neuralSignals.pulses);
      gl.uniform1fv(uniforms.neuralNodes,this.neuralSignals.nodes);
      gl.uniform1fv(uniforms.neuralNodeAges,this.neuralSignals.nodeAges);
      this.neuralPathTexture ??= createNeuralPathTexture(gl);gl.uniform1i(uniforms.neuralPaths,7);
    }else{
      gl.disableVertexAttribArray(this.attributes.neuralData);gl.vertexAttrib4f(this.attributes.neuralData,0,0,0,0);
      gl.disableVertexAttribArray(this.attributes.neuralTangent);gl.vertexAttrib3f(this.attributes.neuralTangent,0,0,0);
    }
    const chaosVisibility = motion && state.chaosExplosionsEnabled ? weights[1] : state.chaosExplosionsEnabled
      ? Math.max(0, Math.min(1, (p - 0.015) / 0.025, (0.10 - p) / 0.035)) : 0;
    gl.uniform1f(uniforms.chaosExplosions, chaosVisibility);
    const sculptureStage = state.stageTransitionActive ? state.stageTransitionTo : state.currentStageIndex;
    gl.uniform2f(uniforms.sculptureMode, p >= 0.20 && sculptureStage >= 2 ? sculptureStage-1 : 0,
      state.stageTransitionActive ? state.morph : 1);

    /*
     * Structural attributes.
     */

    this.renderer.bindAttribute(
      this.buffers.position,
      this.attributes.position,
      3
    );

    this.renderer.bindAttribute(
      this.buffers.target,
      this.attributes.target,
      3
    );

    this.renderer.bindAttribute(
      motion?.active ? motion.seedBuffer : this.buffers.seed,
      this.attributes.seed,
      4
    );

    if (motion) {
      this.renderer.bindAttribute(motion.presenceBuffer, this.attributes.presence, 1);
      // Read the immutable tier value directly from the existing seed store.
      this.renderer.bindAttribute(this.buffers.seed, this.attributes.sizeSeed, 1, gl.FLOAT, false, 16, 8);
    }

    /*
     * Preserve opening choreography
     * and ordinary shader morphing.
     */

    const openingControlled =
      state.currentStageIndex === 0 ||
      state.currentStageIndex === 1;

    const shaderMorph = motion?.active ? 0 :
      openingControlled &&
      !state.stageTransitionActive
        ? 0
        : state.morph;

    gl.uniform1f(
      uniforms.morph,
      shaderMorph
    );

    gl.uniform1f(
      uniforms.time,
      state.time
    );

    gl.uniform1f(
      uniforms.aspect,
      state.aspect
    );

    gl.uniform1f(
      uniforms.pointSize,
      state.pointSize *
        (1 + burst * 0.30)
    );

    gl.uniform1f(
      uniforms.pixelRatio,
      state.pixelRatio
    );

    gl.uniform1f(
      uniforms.energy,
      clamp(
        Math.max(
          state.energy,
          burst * 0.90
        ),
        0,
        1
      )
    );

    gl.uniform2f(
      uniforms.pointer,
      state.pointer[0],
      state.pointer[1]
    );

    gl.uniform1f(
      uniforms.pointerStrength,
      state.pointerStrength
    );

    // The logo-tail visibility lift is never applied to other scenes.
    gl.uniform1f(
      uniforms.openingAccent,
      motion ? weights[0] : this.particleSceneId === 'home' ? 1 : 0
    );

    /* ==========================================================
       CLICK SCATTER
    ========================================================== */

    const elapsedSinceClick =
      state.time - this.clickStartTime;

    const clickAge =
      elapsedSinceClick >= 0 &&
      elapsedSinceClick < 1.4
        ? elapsedSinceClick
        : -1;

    gl.uniform2f(
      uniforms.click,
      this.clickPosition[0],
      this.clickPosition[1]
    );

    gl.uniform1f(
      uniforms.clickAge,
      clickAge
    );

    /* ==========================================================
       PARTICLE COLORS
    ========================================================== */

    const boot=this.bootEntrance;
    gl.uniform4f(uniforms.bootEntrance,boot?.active??0,boot?.unfold??1,boot?.time??0,boot?.reduced??0);
    gl.uniform2f(uniforms.bootViewport,window.innerHeight/Math.max(1,this.gl.canvas.clientHeight),window.innerHeight<=540?.24:.10);
    const themed = particleThemeColors(state.color, state.accentColor,
      motion ? weights[0] : this.particleSceneId === 'home' ? 1 : 0,
      motion ? weights[1] : this.particleSceneId === 'chaos' ? 1 : 0,
      motion ? weights[2] : this.particleSceneId === 'foundation' ? 1 : 0,
      motion ? weights[3] : this.particleSceneId === 'etl' ? 1 : 0,
      motion ? weights[4] : this.particleSceneId === 'database' ? 1 : 0,
      motion ? weights[5] : this.particleSceneId === 'application' ? 1 : 0,
      motion ? weights[6] : this.particleSceneId === 'ecosystem' ? 1 : 0);
    if(themed){
      gl.uniform3f(uniforms.color,themed[0],themed[1],themed[2]);
      gl.uniform3f(uniforms.accentColor,themed[3],themed[4],themed[5]);
    }else{
      gl.uniform3f(uniforms.color,...state.color);
      gl.uniform3f(uniforms.accentColor,...state.accentColor);
    }

    /* ==========================================================
       PARTICLE APPEARANCE
    ========================================================== */

    gl.uniform1f(
      uniforms.opacity,
      state.opacity
    );

    gl.uniform1f(
      uniforms.brightness,
      this.particleBrightness
    );

    gl.uniform1f(
      uniforms.glow,
      this.particleGlow
    );

    /* ==========================================================
       DRAW STRUCTURAL PARTICLES
    ========================================================== */

    /*
     * Shared Foundation spatial settings.
     *
     * Applied after the existing structural
     * particle uniforms, but before drawing.
     *
     * This preserves the original animation,
     * density sampling, hover, and click effects.
     */

    const chaosWeight = this.nativeMotion?.weights[1] ?? 0;
    this.chaosViewDrift ??= { position: [0, 0], velocity: [0, 0], time: state.time };
    let baseSpatial = chaosPointerPose(
      chaosArrivalPose(this.getCurrentParticleSpatial(), chaosWeight),
      chaosWeight, state.pointer, state.time, this.chaosViewDrift);
    const neuralWeight=weights?.[4]??0;
    if(neuralWeight>0){
      // Database-only transient lens/depth range. Authored settings stay stored.
      const blend=(a,b)=>a+(b-a)*neuralWeight;
      baseSpatial={...baseSpatial,cameraDistance:blend(baseSpatial.cameraDistance,2.65),
        minZ:blend(baseSpatial.minZ,-3.1),maxZ:blend(baseSpatial.maxZ,1.1),
        scaleZ:blend(baseSpatial.scaleZ,1.12),perspectiveStrength:blend(baseSpatial.perspectiveStrength,.15)};
    }
    const spatial = this.choreographyOffsets
      ? addSpatialOffsets(baseSpatial, this.choreographyOffsets)
      : baseSpatial;

    this.state.renderedSpatial = spatial;

    /*
     * XYZ position.
     */

    gl.uniform3f(
      uniforms.spatialPosition,
      spatial.positionX,
      spatial.positionY,
      spatial.positionZ
    );

    /*
     * XYZ scale.
     */

    gl.uniform3f(
      uniforms.spatialScale,
      spatial.scaleX,
      spatial.scaleY,
      spatial.scaleZ
    );

    /*
     * XYZ rotation.
     */

    gl.uniformMatrix3fv(
      uniforms.spatialRotation,
      false,
      foundationRotationMatrix(spatial, this.spatialRotationScratch)
    );

    /*
     * Shared camera distance.
     */

    gl.uniform1f(
      uniforms.cameraDistance,
      spatial.cameraDistance
    );

    /*
     * Shared minimum and maximum depth.
     */

    gl.uniform2f(
      uniforms.depthRange,
      spatial.minZ,
      spatial.maxZ
    );

    /*
     * Shared perspective strength.
     */

    gl.uniform1f(
      uniforms.perspectiveStrength,
      spatial.perspectiveStrength
    );

    /*
     * Preserve the original structural draw
     * and distributed particle-density logic.
     */

    if(boot?.active===2){
      // Same native buffers/program, two paint passes only during restoration:
      // the correctly counted chapter fades in while the full-density loader
      // fades out. Neither pass morphs through Opening or skipped chapters.
      gl.uniform4f(uniforms.bootEntrance,3,boot.unfold,boot.time,boot.reduced);
      this.drawVisibleStructuralParticles();
      gl.uniform4f(uniforms.bootEntrance,2,boot.unfold,boot.time,boot.reduced);
      const appearance=this.bootAppearance??=authoredAppearance('home',state.particleCount);
      const color=particleThemeColors(appearance.rgb,appearance.accentRgb,1,0,0,0,0,0,0);
      gl.uniform3f(uniforms.color,...(color?color.slice(0,3):appearance.rgb));
      gl.uniform3f(uniforms.accentColor,...(color?color.slice(3,6):appearance.accentRgb));
      gl.uniform1f(uniforms.opacity,appearance.opacity);
      gl.uniform1f(uniforms.brightness,appearance.brightness);
      gl.uniform1f(uniforms.glow,appearance.glow);
      this.drawVisibleStructuralParticles(state.particleCount);
      // Restore the target material before its existing supporting draws.
      gl.uniform3f(uniforms.color,...(themed?themed.slice(0,3):state.color));
      gl.uniform3f(uniforms.accentColor,...(themed?themed.slice(3,6):state.accentColor));
      gl.uniform1f(uniforms.opacity,state.opacity);
      gl.uniform1f(uniforms.brightness,this.particleBrightness);
      gl.uniform1f(uniforms.glow,this.particleGlow);
      // Helpers keep their original material and use the boot visibility below.
      gl.uniform4f(uniforms.bootEntrance,0,1,boot.time,boot.reduced);
    }else this.drawVisibleStructuralParticles();
  }

  /* ============================================================
     FOUNDATION HELPER COORDINATION
  ============================================================ */

  updateFoundationHelpers() {
    return runModule(
      "particleHelpers",
      "updateFoundationHelpers",
      () =>
        updateFoundationHelpers(
          this.state,
          this.helpers
        )
    );
  }

  renderHelpers(visibility) {
    if (visibility <= 0.001) {
      return;
    }

    runModule(
      "particleHelpers",
      "renderFoundationHelpers",
      () =>
        renderFoundationHelpers(
          this.renderer,
          this.state,
          this.helpers,
          visibility
        )
    );
  }

  /* ============================================================
     MAIN RENDER
  ============================================================ */

  render({ drawOnly = false } = {}) {
    if (this.destroyed) return;

    // The shared compositor can draw the same frame behind and in front of
    // the XMB surface. Update motion/buffers ONCE, then redraw GPU data.
    if (!drawOnly) {
      this.etlSwivel ??= new ETLSwivel();
      this.etlSwivel.update(this.state.pointer,this.state.time,this.state.time===0,this.etlPointerActive!==false);
      this.lastFrameBurst = this.updateAnimatedPositionBuffer();
      if((this.nativeMotion?.weights[4]??0)>0){
        this.databaseOrbit.update(this.state.pointer,this.state.time,this.state.time===0,this.etlPointerActive!==false&&this.databasePointerAllowed);
        this.neuralSignals ??= new NeuralSignals();
        this.neuralSignals.update(this.state.time,this.state.time===0);
      }
      this.uploadStructuralBuffers();
      this.lastFrameHelperVisibility = this.updateFoundationHelpers();
    }

    const boot=this.bootEntrance;
    const amount=boot?.active===2?Math.max(0,Math.min(1,boot.unfold)):1;
    const bootVisibility=amount*amount*(3-2*amount);
    // A background particle population in this engine, not another renderer.
    if (!drawOnly && this.chaosStarsEnabled) {
      const p = this.state.storyProgress;
      const fade = this.nativeMotion ? this.nativeMotion.weights[1] : Math.max(0, Math.min(1, (p - 0.015) / 0.025, (0.10 - p) / 0.035));
      if (fade > 0.001) {
        this.chaosStars ??= createChaosStarField(this.renderer, this.program, this.attributes, this.uniforms);
        this.chaosStars.draw(this.state, fade*bootVisibility);
      }
    }
    this.renderStructuralParticles(this.lastFrameBurst ?? 0);
    const databaseWeight=this.nativeMotion?.weights[4] ?? 0;
    if(databaseWeight>.72){
      const t=Math.min(1,(databaseWeight-.72)/.275);
      this.databaseFilaments ??= createDatabaseFilaments(this.renderer);
      const visibility=t*t*(3-2*t);
      this.databaseFilaments.draw(this,visibility*bootVisibility);
      this.neuralEnergy ??= createNeuralEnergy(this.renderer);
      this.neuralEnergy.draw(this,visibility*bootVisibility);
    }
    const etlWeight=this.nativeMotion?.weights[3] ?? 0;
    if(etlWeight>.90){
      const t=Math.min(1,(etlWeight-.90)/.095);
      this.etlFilaments ??= createETLFilaments(this.renderer);
      this.etlFilaments.draw(this,t*t*(3-2*t)*bootVisibility);
    }
    for(const [id,index,mode]of [['application',5,2]]){
      const weight=this.nativeMotion?.weights[index]??0;
      if(weight>.9){this.presentationFilaments??={};this.presentationFilaments[id]??=createPresentationFilaments(this.renderer,id,mode);const t=Math.min(1,(weight-.9)/.095);this.presentationFilaments[id].draw(this,t*t*(3-2*t)*bootVisibility);}
    }
    const chaosWeight = this.nativeMotion?.weights[1] ?? 0;
    const coreVisibility = chaosWeight * chaosWeight * (3 - 2 * chaosWeight);
    if (coreVisibility > 0.001) {
      this.chaosCoreEnergy ??= createChaosCoreEnergy(this.renderer, this.attributes, this.uniforms);
      this.chaosCoreEnergy.draw(this, coreVisibility*bootVisibility);
    }
    this.renderHelpers((this.lastFrameHelperVisibility ?? 0)*bootVisibility);
  }

  /* ============================================================
     RESOURCE CLEANUP
  ============================================================ */

  destroy() {
    if (this.destroyed) return;

    this.destroyed = true;
    this.nativeMotion?.destroy();
    window.removeEventListener('pointermove',this.handleDatabasePointer);
    this.neuralEnergy?.destroy();this.neuralEnergy=null;
    if(this.neuralPathTexture)this.gl.deleteTexture(this.neuralPathTexture);this.neuralPathTexture=null;
    this.databaseFilaments?.destroy();
    this.databaseFilaments=null;
    if(this.presentationFilaments)Object.values(this.presentationFilaments).forEach(f=>f.destroy());
    this.presentationFilaments=null;
    this.etlFilaments?.destroy();
    this.etlFilaments = null;
    this.chaosCoreEnergy?.destroy();
    this.chaosCoreEnergy = null;
    this.chaosStars?.destroy();
    this.chaosStars = null;

    /*
     * Remove appearance subscription.
     */

    this.unsubscribeParticleAppearance?.();

    /*
     * Remove click interaction listener.
     */

    window.removeEventListener(
      "pointerdown",
      this.handleParticlePointerDown,
      true
    );

    /*
     * Release the density index buffer
     * ONLY during destruction.
     */

    if (this.particleIndexBuffer) {
      this.gl.deleteBuffer(
        this.particleIndexBuffer
      );

      this.particleIndexBuffer = null;
    }

    /*
     * Preserve helper particle cleanup.
     */

    runModule(
      "particleHelpers",
      "destroy",
      () =>
        destroyParticleHelpers(
          this.renderer,
          this.helpers
        )
    );

    if (this.program) {
      this.renderer.destroyProgram(
        this.program
      );
    }

    if (this.buffers) {
      for (
        const buffer of
        Object.values(this.buffers)
      ) {
        this.renderer.destroyBuffer(
          buffer
        );
      }
    }

    this.program = null;
    this.attributes = null;
    this.uniforms = null;
    this.buffers = null;
  }
}
