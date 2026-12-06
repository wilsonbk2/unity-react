
/*
 * particleHelpers.js
 *
 * Owns the Foundation's independent dust and sparkle effects.
 * Preserves their original motion, visibility, shaders, and blending.
 * Uses shared Foundation geometry and XYZ buffers without duplicating
 * structural-wave calculations.
 */

import {
  getHelperWavePoint,
  FOUNDATION_CAMERA,
  FOUNDATION_MIN_Z,
  FOUNDATION_MAX_Z,
} from "./particleFoundation";

import {
  foundationSpatialForScene,
  foundationRotationMatrix,
} from "../spatial/foundationSpatial";

const TAU = Math.PI * 2;
// Reuse the tiny matrix buffer for Foundation dust/sparkle draws.
const helperSpatialRotationScratch = new Float32Array(9);

export const FOUNDATION_DUST_COUNT = 5000;
export const FOUNDATION_SPARKLE_COUNT = 180;
/*
 * Phase 2:
 * Use authentic XMB sparkles instead of our
 * original Foundation sparkle renderer.
 *
 * Set true to restore the custom sparkles.
 */
export const FOUNDATION_CUSTOM_SPARKLES_ENABLED = false;
export const FOUNDATION_DUST_SIZE = 3;
export const FOUNDATION_DUST_OPACITY = 0.07;
export const FOUNDATION_DUST_SPEED = 0.07;
export const FOUNDATION_DUST_JITTER = 3.18;
export const FOUNDATION_DUST_DEPTH_JITTER = 0.30;

export const FOUNDATION_SPARKLE_SIZE = 1.15;
export const FOUNDATION_SPARKLE_OPACITY = 0.85;
export const FOUNDATION_SPARKLE_SPEED = 0.18;
export const FOUNDATION_SPARKLE_JITTER = 0.16;
export const FOUNDATION_SPARKLE_DEPTH_JITTER = 0.18;

export const FOUNDATION_HELPER_FADE_IN_START = 0.18;
export const FOUNDATION_HELPER_FADE_IN_END = 0.72;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/*
 * Convert an original screen-space offset into an XYZ offset.
 * This keeps dust and sparkle placement consistent with the
 * existing visual while depth projection moves into the shader.
 */
function offsetToWorld(state, z, x, y) {
  const safeZ = clamp(z, FOUNDATION_MIN_Z, FOUNDATION_MAX_Z);
  const inversePerspective =
    Math.max(0.45, FOUNDATION_CAMERA - safeZ) /
    FOUNDATION_CAMERA;

  return [
    x * state.aspect * inversePerspective,
    y * inversePerspective,
  ];
}

const sharedFoundationSpatial = `
uniform vec3 uSpatialPosition;
uniform vec3 uSpatialScale;
uniform mat3 uSpatialRotation;

uniform float uSharedCameraDistance;
uniform vec2 uSharedDepthRange;
uniform float uSharedPerspectiveStrength;

/*
 * Transform a 3D position using the same
 * matrix and scale as the XMB wave.
 */

vec3 linkedSpatialPosition(vec3 position) {
  return
    uSpatialRotation *
    (position * uSpatialScale) +
    uSpatialPosition;
}

/*
 * Remap the original depth interval into
 * the user-selected interval.
 *
 * Defaults:
 * - Minimum Z = -0.85
 * - Maximum Z = 1.15
 *
 * At these defaults, the original depth
 * values are preserved.
 */

float linkedSpatialDepth(float originalZ) {
  float depthScale =
    max(
      0.01,
      uSharedDepthRange.y -
      uSharedDepthRange.x
    ) / 2.0;

  float depthCenter =
    (
      uSharedDepthRange.x +
      uSharedDepthRange.y
    ) * 0.5;

  return clamp(
    (originalZ - 0.15) *
      depthScale +
      depthCenter,

    uSharedDepthRange.x,
    uSharedDepthRange.y
  );
}

/*
 * Shared framing zoom.
 *
 * The original camera distance of 2.65
 * produces a zoom factor of exactly 1.
 */

float linkedSpatialZoom() {
  return
    2.65 /
    max(
      0.45,
      uSharedCameraDistance
    );
}

/*
 * Apply the XMB perspective adjustment
 * in addition to the original particle
 * perspective.
 *
 * A strength of zero preserves the
 * particle system's original projection.
 */

float linkedExtraPerspective(
  float perspective
) {
  return mix(
    1.0,
    perspective,
    clamp(
      uSharedPerspectiveStrength,
      0.0,
      1.0
    )
  );
}
`;

/* ============================================================
   WEBGL2 DUST SHADERS
============================================================ */

const dustVertexShader = `
precision highp float;

in vec3 aPosition;
in vec4 aSeed;

uniform float uTime;
uniform float uPointSize;
uniform float uPixelRatio;
uniform float uAspect;
uniform float uOpacity;

${sharedFoundationSpatial}

out float vOpacity;
out float vSeed;

void main() {
  float driftAngle =
    uTime * (0.35 + aSeed.x * 0.55) +
    aSeed.y * 6.2831853;

  vec2 drift =
    vec2(cos(driftAngle), sin(driftAngle)) * 0.012;


  /*
   * Apply the same Foundation transformation
   * to atmospheric dust and custom sparkles.
   */

  vec3 spatial = linkedSpatialPosition(
    aPosition
  );

  float z = linkedSpatialDepth(
    spatial.z
  );

  float cameraDistance = max(
    0.45,
    uSharedCameraDistance
  );

  float perspective =
    cameraDistance /
    max(
      0.45,
      cameraDistance - z
    );

  float effectivePerspective =
    perspective *
    linkedExtraPerspective(
      perspective
    );

  /*
   * Preserve existing helper movement
   * and aspect-ratio correction.
   */

  vec2 position = vec2(
    spatial.x *
      effectivePerspective /
      max(0.1, uAspect),

    spatial.y *
      effectivePerspective
  ) + drift;

  gl_Position = vec4(
    position.x /
      max(0.1, uAspect) *
      linkedSpatialZoom(),

    position.y *
      linkedSpatialZoom(),

    -z / cameraDistance,
    1.0
  );

  float sizeVariation =
    0.65 + aSeed.z * 0.65;

  gl_PointSize =
    uPointSize * uPixelRatio * sizeVariation;

  vOpacity =
    uOpacity * (0.55 + aSeed.w * 0.45);

  vSeed = aSeed.x;
}
`;

const dustFragmentShader = `
precision highp float;

in float vOpacity;
in float vSeed;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  float h = dot(p, p + vec2(45.32));
  p += vec2(h);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);

  f = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(
    mix(a, b, f.x),
    mix(c, d, f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;

  for (int i = 0; i < 4; i++) {
    value += noise(p) * amplitude;
    p *= 2.0;
    amplitude *= 0.5;
  }

  return value;
}

void main() {
  vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;

  float cloudNoise = fbm(
    uv * 2.4 +
    vec2(vSeed * 13.7, vSeed * 7.3)
  );

  float detailNoise = fbm(
    uv * 5.5 +
    vec2(vSeed * 31.0, vSeed * 17.0)
  );

  vec2 warpedUv =
    uv +
    vec2(
      cloudNoise - 0.5,
      detailNoise - 0.5
    ) * 0.35;

  float distanceFromCenter = length(warpedUv);

  float shape =
    1.0 -
    smoothstep(0.15, 1.15, distanceFromCenter);

  float density = mix(0.15, 1.0, cloudNoise);
  density *= mix(0.55, 1.0, detailNoise);
  density = pow(max(density, 0.0), 1.8);

  float alpha = shape * density * vOpacity;

  if (alpha < 0.001) {
    discard;
  }

  outColor = vec4(0.62, 0.74, 0.90, alpha);
}
`;

/* ============================================================
   WEBGL2 SPARKLE SHADERS
============================================================ */

const sparkleVertexShader = `
precision highp float;

in vec3 aPosition;
in vec4 aSeed;

uniform float uTime;
uniform float uPointSize;
uniform float uPixelRatio;
uniform float uAspect;
uniform float uOpacity;

${sharedFoundationSpatial}

out float vOpacity;
out float vTwinkle;

void main() {
  float twinkle =
    0.72 +
    0.28 *
    sin(
      uTime * (3.0 + aSeed.x * 4.0) +
      aSeed.y * 25.0
    );

  float angle =
    uTime * (0.45 + aSeed.z * 0.35) +
    aSeed.w * 6.2831853;

  vec2 drift =
    vec2(cos(angle), sin(angle)) * 0.008;


  /*
   * Apply the same Foundation transformation
   * to atmospheric dust and custom sparkles.
   */

  vec3 spatial = linkedSpatialPosition(
    aPosition
  );

  float z = linkedSpatialDepth(
    spatial.z
  );

  float cameraDistance = max(
    0.45,
    uSharedCameraDistance
  );

  float perspective =
    cameraDistance /
    max(
      0.45,
      cameraDistance - z
    );

  float effectivePerspective =
    perspective *
    linkedExtraPerspective(
      perspective
    );

  /*
   * Preserve existing helper movement
   * and aspect-ratio correction.
   */

  vec2 position = vec2(
    spatial.x *
      effectivePerspective /
      max(0.1, uAspect),

    spatial.y *
      effectivePerspective
  ) + drift;

  gl_Position = vec4(
    position.x /
      max(0.1, uAspect) *
      linkedSpatialZoom(),

    position.y *
      linkedSpatialZoom(),

    -z / cameraDistance,
    1.0
  );

  gl_PointSize =
    uPointSize *
    uPixelRatio *
    (0.75 + 0.55 * twinkle);

  vOpacity = uOpacity * twinkle;
  vTwinkle = twinkle;
}
`;

const sparkleFragmentShader = `
precision highp float;

in float vOpacity;
in float vTwinkle;

out vec4 outColor;

void main() {
  vec2 centered =
    gl_PointCoord - vec2(0.5);

  float radius = length(centered) * 2.0;

  float core = pow(
    max(0.0, 1.0 - radius * 1.75),
    5.0
  );

  float horizontal =
    exp(-abs(centered.x) * 34.0) *
    (
      1.0 -
      smoothstep(
        0.16,
        0.50,
        abs(centered.y)
      )
    );

  float vertical =
    exp(-abs(centered.y) * 34.0) *
    (
      1.0 -
      smoothstep(
        0.16,
        0.50,
        abs(centered.x)
      )
    );

  float ray = max(horizontal, vertical);

  float alpha =
    (core + ray * 0.72) *
    vOpacity;

  if (alpha < 0.003) {
    discard;
  }

  outColor = vec4(1.0, 1.0, 1.0, alpha);
}
`;

/* ============================================================
   HELPER STATE AND SEEDS
============================================================ */

export function generateHelperSeeds(destination) {
  for (let i = 0; i < destination.length; i += 1) {
    destination[i] = Math.random();
  }

  return destination;
}

export function createParticleHelperState() {
  const helpers = {
    dustPositionData:
      new Float32Array(FOUNDATION_DUST_COUNT * 3),

    dustSeedData:
      new Float32Array(FOUNDATION_DUST_COUNT * 4),

    sparklePositionData:
      new Float32Array(FOUNDATION_SPARKLE_COUNT * 3),

    sparkleSeedData:
      new Float32Array(FOUNDATION_SPARKLE_COUNT * 4),

    dustGPU: null,
    sparkleGPU: null,
  };

  generateHelperSeeds(helpers.dustSeedData);
  generateHelperSeeds(helpers.sparkleSeedData);

  return helpers;
}

/* ============================================================
   DUST MOTION
============================================================ */

export function updateFoundationDust(state, helpers) {
  const time = state.time;
  const seeds = helpers.dustSeedData;
  const positions = helpers.dustPositionData;

  for (let i = 0; i < FOUNDATION_DUST_COUNT; i += 1) {
    const offset = i * 3;
    const seedOffset = i * 4;

    const seedA = seeds[seedOffset];
    const seedB = seeds[seedOffset + 1];
    const seedC = seeds[seedOffset + 2];
    const seedD = seeds[seedOffset + 3];

    // Original slow wave-relative cloud motion.
    const u =
      (seedA + time * FOUNDATION_DUST_SPEED * 0.018) % 1;

    const wave = getHelperWavePoint(
      state,
      u,
      time * FOUNDATION_DUST_SPEED,
      seedD < 0.5,
    );

    // Original cloud width, height, and turbulent drift.
    const cloudWidth = (seedB - 0.5) * 0.26;
    const cloudHeight = (seedC - 0.5) * 0.34;

    const driftX =
      Math.sin(
        time * 0.21 +
        seedA * TAU * 4.0 +
        seedD * 8.0,
      ) * 0.035;

    const driftY =
      Math.cos(
        time * 0.17 +
        seedB * TAU * 5.0 +
        seedC * 7.0,
      ) * 0.035;

    const [dx, dy] = offsetToWorld(
      state,
      wave[2],
      cloudWidth + driftX,
      cloudHeight + driftY,
    );

    positions[offset] = wave[0] + dx;
    positions[offset + 1] = wave[1] + dy;
    positions[offset + 2] = wave[2];
  }

  return positions;
}

/* ============================================================
   SPARKLE MOTION
============================================================ */

export function updateFoundationSparkles(state, helpers) {
  const time = state.time;
  const seeds = helpers.sparkleSeedData;
  const positions = helpers.sparklePositionData;

  for (let i = 0; i < FOUNDATION_SPARKLE_COUNT; i += 1) {
    const offset = i * 3;
    const seedOffset = i * 4;

    const seedA = seeds[seedOffset];
    const seedB = seeds[seedOffset + 1];
    const seedC = seeds[seedOffset + 2];
    const seedD = seeds[seedOffset + 3];

    const u =
      (seedA + time * FOUNDATION_SPARKLE_SPEED * 0.015) % 1;

    const wave = getHelperWavePoint(
      state,
      u,
      time * FOUNDATION_SPARKLE_SPEED,
      seedA < 0.32,
    );

    // Original loose orbit around the Foundation wave.
    const orbitAngle = seedB * TAU;
    const orbitRadius = 0.08 + seedC * 0.24;

    const offsetX =
      Math.cos(orbitAngle) * orbitRadius;

    const offsetY =
      Math.sin(orbitAngle) * orbitRadius * 0.72;

    // Independent slow drift.
    const driftX =
      Math.sin(
        time * 0.24 +
        seedD * TAU * 3.0,
      ) * FOUNDATION_SPARKLE_JITTER;

    const driftY =
      Math.cos(
        time * 0.31 +
        seedA * TAU * 4.0,
      ) * FOUNDATION_SPARKLE_JITTER;

    const [dx, dy] = offsetToWorld(
      state,
      wave[2],
      offsetX + driftX,
      offsetY + driftY,
    );

    positions[offset] = wave[0] + dx;
    positions[offset + 1] = wave[1] + dy;
    positions[offset + 2] = wave[2];
  }

  return positions;
}

/* ============================================================
   VISIBILITY AND FADING
============================================================ */

export function getFoundationHelperVisibility(state) {
  if (state.motionFrame) return state.motionFrame.weights[2];
  if (state.openingTransitionType === "chaos-to-foundation") {
    return clamp(
      (
        state.currentOpeningProgress -
        FOUNDATION_HELPER_FADE_IN_START
      ) /
      (
        FOUNDATION_HELPER_FADE_IN_END -
        FOUNDATION_HELPER_FADE_IN_START
      ),
      0,
      1,
    );
  }

  if (state.openingTransitionType === "foundation-to-chaos") {
    return 1 - state.currentOpeningProgress;
  }

  if (state.currentStageIndex === 1) {
    if (
      state.stageTransitionActive &&
      state.targetStageIndex !== 1
    ) {
      return 1 - state.morph;
    }

    return 1;
  }

  if (
    state.stageTransitionActive &&
    state.targetStageIndex === 1
  ) {
    return clamp(state.morph * 1.15, 0, 1);
  }

  return 0;
}

// Compatibility name used by the earlier modular draft.
export const getHelperFade = getFoundationHelperVisibility;

export function updateFoundationHelpers(state, helpers) {
  const visibility = getFoundationHelperVisibility(state);

  if (visibility <= 0.001) {
    return visibility;
  }

      updateFoundationDust(state, helpers);

      if (FOUNDATION_CUSTOM_SPARKLES_ENABLED) {
        updateFoundationSparkles(state, helpers);
      }

  return visibility;
}

/* ============================================================
   GPU RESOURCE CREATION
============================================================ */

function createHelperLayer(renderer, vertex, fragment, positions, seeds) {
  const program = renderer.createProgram(vertex, fragment);

  return {
    program,

    attributes: {
      position: renderer.getAttributeLocation(program, "aPosition"),
      seed: renderer.getAttributeLocation(program, "aSeed"),
    },

    uniforms: {
      time: renderer.getUniformLocation(program, "uTime"),
      pointSize: renderer.getUniformLocation(program, "uPointSize"),
      pixelRatio: renderer.getUniformLocation(program, "uPixelRatio"),
      aspect: renderer.getUniformLocation(program, "uAspect"),
      opacity: renderer.getUniformLocation(program, "uOpacity"),

      spatialPosition: renderer.getUniformLocation(
        program, "uSpatialPosition"
      ),

      spatialScale: renderer.getUniformLocation(
        program, "uSpatialScale"
      ),

      spatialRotation: renderer.getUniformLocation(
        program, "uSpatialRotation"
      ),

      cameraDistance: renderer.getUniformLocation(
        program, "uSharedCameraDistance"
      ),

      depthRange: renderer.getUniformLocation(
        program, "uSharedDepthRange"
      ),

      perspectiveStrength: renderer.getUniformLocation(
        program, "uSharedPerspectiveStrength"
      ),
    },

    buffers: {
      position: renderer.createBuffer(positions),
      seed: renderer.createBuffer(seeds),
    },
  };
}

export function createParticleHelperResources(renderer, helpers) {
  helpers.dustGPU = createHelperLayer(
    renderer,
    dustVertexShader,
    dustFragmentShader,
    helpers.dustPositionData,
    helpers.dustSeedData,
  );

  helpers.sparkleGPU = createHelperLayer(
    renderer,
    sparkleVertexShader,
    sparkleFragmentShader,
    helpers.sparklePositionData,
    helpers.sparkleSeedData,
  );

  return helpers;
}

/* ============================================================
   WEBGL RENDERING
============================================================ */

function renderHelperLayer(
  renderer,
  state,
  gpu,
  positions,
  count,
  size,
  opacity,
  visibility,
) {
  const gl = renderer.gl;

  renderer.updateBuffer(
    gpu.buffers.position,
    positions,
    gl.DYNAMIC_DRAW,
  );

  gl.useProgram(gpu.program);

  renderer.bindAttribute(
    gpu.buffers.position,
    gpu.attributes.position,
    3,
  );

  renderer.bindAttribute(
    gpu.buffers.seed,
    gpu.attributes.seed,
    4,
  );

  gl.uniform1f(gpu.uniforms.time, state.time);
  gl.uniform1f(
    gpu.uniforms.pointSize,
    state.pointSize * size,
  );
  gl.uniform1f(gpu.uniforms.pixelRatio, state.pixelRatio);
  gl.uniform1f(gpu.uniforms.aspect, state.aspect);
  gl.uniform1f(
    gpu.uniforms.opacity,
    opacity * visibility,
  );

  /*
   * Upload the shared 3D transform
   * before drawing atmospheric particles.
   */

  const spatial =
    foundationSpatialForScene(
      "foundation"
    );

  gl.uniform3f(
    gpu.uniforms.spatialPosition,
    spatial.positionX,
    spatial.positionY,
    spatial.positionZ
  );

  gl.uniform3f(
    gpu.uniforms.spatialScale,
    spatial.scaleX,
    spatial.scaleY,
    spatial.scaleZ
  );

  gl.uniformMatrix3fv(
    gpu.uniforms.spatialRotation,
    false,
    foundationRotationMatrix(spatial, helperSpatialRotationScratch)
  );

  gl.uniform1f(
    gpu.uniforms.cameraDistance,
    spatial.cameraDistance
  );

  gl.uniform2f(
    gpu.uniforms.depthRange,
    spatial.minZ,
    spatial.maxZ
  );

  gl.uniform1f(
    gpu.uniforms.perspectiveStrength,
    spatial.perspectiveStrength
  );

  renderer.drawPoints(count);
}

/*
 * Preserves the original additive blending for both helper layers.
 * Always restores the previous blend state afterward.
 */
export function renderFoundationHelpers(
  renderer,
  state,
  helpers,
  visibility,
) {
  if (visibility <= 0.001) return;

  if (!helpers.dustGPU || !helpers.sparkleGPU) {
    throw new Error(
      "particleHelpers.js: GPU resources have not been initialized.",
    );
  }

  const gl = renderer.gl;
  const wasBlending = gl.isEnabled(gl.BLEND);

  const previousBlend = [
    gl.getParameter(gl.BLEND_SRC_RGB),
    gl.getParameter(gl.BLEND_DST_RGB),
    gl.getParameter(gl.BLEND_SRC_ALPHA),
    gl.getParameter(gl.BLEND_DST_ALPHA),
  ];

  try {
    gl.enable(gl.BLEND);

    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE,
      gl.SRC_ALPHA,
      gl.ONE,
    );

    // ==========================================
    // ATMOSPHERIC DUST — KEEP ENABLED
    // ==========================================

    renderHelperLayer(
      renderer,
      state,
      helpers.dustGPU,
      helpers.dustPositionData,
      FOUNDATION_DUST_COUNT,
      FOUNDATION_DUST_SIZE,
      FOUNDATION_DUST_OPACITY,
      visibility,
    );

    // ==========================================
    // CUSTOM SPARKLES — DISABLED BY DEFAULT
    // ==========================================

    if (FOUNDATION_CUSTOM_SPARKLES_ENABLED) {
      renderHelperLayer(
        renderer,
        state,
        helpers.sparkleGPU,
        helpers.sparklePositionData,
        FOUNDATION_SPARKLE_COUNT,
        FOUNDATION_SPARKLE_SIZE,
        FOUNDATION_SPARKLE_OPACITY,
        visibility,
      );
    }

  } finally {
    gl.blendFuncSeparate(...previousBlend);

    if (!wasBlending) {
      gl.disable(gl.BLEND);
    }
  }
}
/* ============================================================
   RESET, VALIDATION, AND CLEANUP
============================================================ */

export function resetParticleHelpers(helpers) {
  helpers.dustPositionData.fill(0);
  helpers.sparklePositionData.fill(0);
  return helpers;
}

export function validateParticleHelperState(helpers) {
  const buffers = [
    ["dustPositionData", FOUNDATION_DUST_COUNT * 3],
    ["dustSeedData", FOUNDATION_DUST_COUNT * 4],
    ["sparklePositionData", FOUNDATION_SPARKLE_COUNT * 3],
    ["sparkleSeedData", FOUNDATION_SPARKLE_COUNT * 4],
  ];

  for (const [name, length] of buffers) {
    if (
      !(helpers?.[name] instanceof Float32Array) ||
      helpers[name].length !== length
    ) {
      throw new RangeError(
        `particleHelpers.js: ${name} requires ${length} values.`,
      );
    }
  }

  return true;
}

function destroyHelperLayer(renderer, gpu) {
  if (!gpu) return;

  renderer.destroyProgram(gpu.program);
  renderer.destroyBuffer(gpu.buffers.position);
  renderer.destroyBuffer(gpu.buffers.seed);
}

export function destroyParticleHelpers(renderer, helpers) {
  destroyHelperLayer(renderer, helpers.dustGPU);
  destroyHelperLayer(renderer, helpers.sparkleGPU);

  helpers.dustGPU = null;
  helpers.sparkleGPU = null;
}
