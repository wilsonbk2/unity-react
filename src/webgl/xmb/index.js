
/*
 * src/webgl/xmb/index.js
 *
 * XMB rendering engine entry point.
 *
 * Phase 2:
 * - Authentic spline wave renderer
 * - Independent XYZ transformations
 * - Authentic XMB sparkle renderer
 * - Separate wave and sparkle configurations
 *
 * All engine files remain in src/webgl/xmb.
 */

import "./spline-settings.js";
import "./particles-settings.js";

import "./spline-reverse.js";
import "./spline.js";
import "./particles.js";

/* ============================================================
   ENGINE VALIDATION
============================================================ */

function requireXMBWaveEngine() {
  if (!window.SPLINE_SETTINGS) {
    throw new Error(
      "XMB spline settings are unavailable."
    );
  }

  if (!window.PS3SplineReverse) {
    throw new Error(
      "XMB reverse spline pipeline is unavailable."
    );
  }

  if (
    typeof window.createSplineLayer !== "function"
  ) {
    throw new Error(
      "XMB spline renderer is unavailable."
    );
  }
}

function requireXMBSparkleEngine() {
  if (!window.PARTICLE_SETTINGS) {
    throw new Error(
      "XMB sparkle settings are unavailable."
    );
  }

  if (
    typeof window.createParticlesLayer !== "function"
  ) {
    throw new Error(
      "XMB sparkle renderer is unavailable."
    );
  }
}

/* ============================================================
   SPLINE WAVE
============================================================ */

export function createXMBWave(
  gl,
  canvas,
  options = {}
) {
  requireXMBWaveEngine();

  const wave = window.createSplineLayer(
    gl,
    canvas,
    options
  );

  if (options.transform) {
    wave.setTransform(options.transform);
  }

  return wave;
}

/* ============================================================
   ORIGINAL XMB SPARKLES
============================================================ */

export function createXMBSparkles(
  gl,
  canvas
) {
  requireXMBSparkleEngine();

  /*
   * Uses the same WebGL2 context as the XMB wave,
   * matching the original XMB rendering approach.
   */
  return window.createParticlesLayer(
    gl,
    canvas
  );
}

/* ============================================================
   SPLINE CONFIGURATION
============================================================ */

export function getXMBSettings() {
  return window.SPLINE_SETTINGS;
}

export function getXMBSettingsMeta() {
  return window.SPLINE_SETTINGS_META;
}

export function getXMBTransformDefaults() {
  return {
    ...window.XMB_TRANSFORM_SETTINGS,
  };
}

export function getXMBTransformMeta() {
  return window.XMB_TRANSFORM_SETTINGS_META;
}

/* ============================================================
   SPARKLE CONFIGURATION
============================================================ */

export function getXMBSparkleSettings() {
  return window.PARTICLE_SETTINGS;
}

export function getXMBSparkleSettingsMeta() {
  return window.PARTICLE_SETTINGS_META;
}
