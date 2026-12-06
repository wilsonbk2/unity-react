
/*
 * scenePresets.js
 *
 * Story anchors, gradient assignments,
 * custom overrides, and browser persistence.
 *
 * This is the central configuration layer
 * for the upcoming scene visual editor.
 */

import {
  GRADIENT_PRESETS,
  DEFAULT_GRADIENT_ID,
  getGradientPreset,
} from "../webgl/background/gradientPresets";

// Keep the established STORY_SCENES export available to existing callers.
import { STORY_SCENES, getSceneAtProgress, getSceneSettingsId, isSceneSettingsId } from "./sceneRegistry";
export { STORY_SCENES, getSceneAtProgress };

/*
 * Default assignments are editable.
 *
 * Individual scenes reference palette names,
 * not hardcoded hex colors.
 */
export const DEFAULT_SCENE_GRADIENTS = {
  home: "midnight",
  chaos: "steel-blue",
  foundation: "xmb-classic",
  database: "deep-ocean",
  etl: "teal-glow",
  application: "steel-blue",
  evolution: "violet-depth",
};

const STORAGE_KEY = "unity-scene-gradients-v1";
const CHANGE_EVENT = "unity-scene-gradients-changed";

function validHex(value) {
  return (
    typeof value === "string" &&
    /^#[0-9a-fA-F]{6}$/.test(value)
  );
}

function safeNumber(value, fallback, min, max) {
  const number = Number(value);

  return Number.isFinite(number)
    ? Math.max(min, Math.min(max, number))
    : fallback;
}

/*
 * Resolve a story progress value to its
 * nearest known journey anchor.
 */
export function loadSceneGradientConfig() {
  if (typeof window === "undefined") {
    return {
      assignments: {},
      overrides: {},
    };
  }

  try {
    const saved = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ||
      "{}"
    );

    return {
      assignments:
        saved.assignments &&
        typeof saved.assignments === "object" &&
        !Array.isArray(saved.assignments)
          ? saved.assignments
          : {},

      overrides:
        saved.overrides &&
        typeof saved.overrides === "object" &&
        !Array.isArray(saved.overrides)
          ? saved.overrides
          : {},
    };
  } catch {
    return {
      assignments: {},
      overrides: {},
    };
  }
}

/*
 * Save edits without changing source defaults.
 *
 * All visual editor controls will eventually
 * call this same function.
 */
export function saveSceneGradientConfig(config) {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      assignments: config.assignments || {},
      overrides: config.overrides || {},
    })
  );

  window.dispatchEvent(
    new Event(CHANGE_EVENT)
  );
}

export function getSceneGradient(
  sceneId,
  config = loadSceneGradientConfig()
) {
  sceneId = getSceneSettingsId(sceneId);
  const sceneExists = isSceneSettingsId(sceneId);

  const id = sceneExists ? sceneId : "home";

  const requestedPreset =
    config.assignments?.[id] ||
    DEFAULT_SCENE_GRADIENTS[id] ||
    DEFAULT_GRADIENT_ID;

  const presetId =
    Object.prototype.hasOwnProperty.call(
      GRADIENT_PRESETS,
      requestedPreset
    )
      ? requestedPreset
      : DEFAULT_GRADIENT_ID;

  const preset = getGradientPreset(presetId);

  const override = config.overrides?.[id] || {};

  return {
    name: preset.name,

    top: validHex(override.top)
      ? override.top
      : preset.top,

    bottom: validHex(override.bottom)
      ? override.bottom
      : preset.bottom,

    angle: safeNumber(
      override.angle,
      preset.angle,
      0,
      360
    ),

    intensity: safeNumber(
      override.intensity,
      preset.intensity,
      0,
      2
    ),
  };
}

/*
 * Assign a named color preset to any scene.
 * Does not affect any other scene.
 */
export function assignSceneGradient(
  sceneId,
  presetId
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    !isSceneSettingsId(sceneId) ||
    !Object.prototype.hasOwnProperty.call(
      GRADIENT_PRESETS,
      presetId
    )
  ) {
    throw new Error(
      "Invalid scene or gradient preset."
    );
  }

  const config = loadSceneGradientConfig();

  config.assignments[sceneId] = presetId;

  // Clear prior custom colors on reassignment.
  delete config.overrides[sceneId];

  saveSceneGradientConfig(config);
}

/*
 * Change one scene's colors without modifying
 * the reusable named gradient preset.
 */
export function overrideSceneGradient(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    !isSceneSettingsId(sceneId)
  ) {
    throw new Error("Invalid scene.");
  }

  const config = loadSceneGradientConfig();

  config.overrides[sceneId] = {
    ...config.overrides[sceneId],
    ...patch,
  };

  saveSceneGradientConfig(config);
}

export function resetSceneGradient(sceneId) {
  sceneId = getSceneSettingsId(sceneId);
  const config = loadSceneGradientConfig();

  delete config.assignments[sceneId];
  delete config.overrides[sceneId];

  saveSceneGradientConfig(config);
}

export function subscribeSceneGradients(callback) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    CHANGE_EVENT,
    callback
  );

  window.addEventListener(
    "storage",
    callback
  );

  return () => {
    window.removeEventListener(
      CHANGE_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      callback
    );
  };
}
