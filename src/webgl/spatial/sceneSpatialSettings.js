import { getSceneSettingsId, isSceneSettingsId } from "../../scenes/sceneRegistry";

/*
 * sceneSpatialSettings.js
 *
 * Scene-specific 3D transformation settings.
 *
 * Development:
 *   Persistent localStorage settings.
 *
 * Production:
 *   Published defaults with temporary visitor edits.
 *
 * The configuration supports independently stored
 * wave and particle transforms.
 */


import sculptureLegacyPoses from '../../scenes/sculptureLegacyPoses.json';
import publishedDefaults from "../../scenes/backgroundDefaults.json";

export const SPATIAL_STORAGE_KEY =
  "unity-scene-spatial-v1";

export const SPATIAL_CHANGE_EVENT =
  "unity-scene-spatial-changed";

/*
 * Neutral transformation values.
 *
 * These preserve the existing appearance when
 * the scene has no saved spatial configuration.
 */

export const DEFAULT_SPATIAL_TRANSFORM = {
  positionX: 0,
  positionY: 0,
  positionZ: 0,

  rotationX: 0,
  rotationY: 0,
  rotationZ: 0,

  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,

  cameraDistance: 2.65,
  perspectiveStrength: 0,

  minZ: -0.85,
  maxZ: 1.15,
};

export const SPATIAL_LIMITS = {
  positionX: [-4, 4],
  positionY: [-4, 4],
  positionZ: [-2, 2],

  rotationX: [-180, 180],
  rotationY: [-180, 180],
  rotationZ: [-180, 180],

  scaleX: [0.1, 4],
  scaleY: [0.1, 4],
  scaleZ: [0.1, 4],

  cameraDistance: [1.5, 8],
  perspectiveStrength: [0, 1],

  minZ: [-3, 0],
  maxZ: [0, 3],
};

const TARGETS = ["wave", "particles"];

let productionSessionConfig = null;

const isObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

function validScene(sceneId) {
  return isSceneSettingsId(sceneId);
}

function normalizeTransform(
  source,
  defaults = DEFAULT_SPATIAL_TRANSFORM
) {
  const input = isObject(source) ? source : {};
  const result = { ...defaults };

  for (const [key, limits] of Object.entries(
    SPATIAL_LIMITS
  )) {
    if (input[key] == null) continue;

    const value = Number(input[key]);

    if (!Number.isFinite(value)) continue;

    result[key] = clamp(
      value,
      limits[0],
      limits[1]
    );
  }

  /*
   * Ensure the depth limits remain ordered.
   */

  if (result.minZ >= result.maxZ) {
    result.minZ = Math.min(
      result.minZ,
      result.maxZ - 0.01
    );
  }

  return result;
}

function normalizeConfig(source) {
  const input = isObject(source) ? source : {};
  const scenes = {};

  if (!isObject(input.scenes)) {
    return { scenes };
  }

  for (const [sceneId, values] of Object.entries(
    input.scenes
  )) {
    if (
      !validScene(sceneId) ||
      !isObject(values)
    ) {
      continue;
    }

    const normalizedScene = {};

    for (const target of TARGETS) {
      if (isObject(values[target])) {
        normalizedScene[target] =
          normalizeTransform(values[target]);
      }
    }

    if (
      Object.keys(normalizedScene).length > 0
    ) {
      scenes[sceneId] = normalizedScene;
    }
  }

  return { scenes };
}

function getPublishedConfig() {
  return normalizeConfig(
    publishedDefaults?.settings?.[
      SPATIAL_STORAGE_KEY
    ]
  );
}

export function loadSceneSpatialConfig() {
  const published = getPublishedConfig();
  if (typeof window === "undefined") {
    return productionSessionConfig ?? published;
  }

  // Preserve previous 3D editor coordinates on the SAME browser origin,
  // regardless of Vite development/preview build mode or future releases.
  let saved = productionSessionConfig;
  try {
    const stored = window.localStorage.getItem(SPATIAL_STORAGE_KEY);
    if (stored) saved = normalizeConfig(JSON.parse(stored));
  } catch (error) {
    console.warn("Unity 3D settings: browser storage unavailable; using session values", error);
  }
  if (!saved) return published;
  const scenes = { ...published.scenes };
  for (const [sceneId, values] of Object.entries(saved.scenes)) {
    scenes[sceneId] = { ...(scenes[sceneId] || {}), ...values };
  }
  return { scenes };
}

export function getSceneSpatialTransform(
  sceneId,
  target = "wave",
  config = loadSceneSpatialConfig()
) {
  sceneId = getSceneSettingsId(sceneId);
  if (!TARGETS.includes(target)) {
    return { ...DEFAULT_SPATIAL_TRANSFORM };
  }

  const input = config.scenes?.[sceneId]?.[target];
  // Recognize only the exact retired demo pose; do not clear custom transforms.
  // UI and renderer resolve the same authored neutral pose after this migration.
  const retiredChaosPose = {"positionX": -0.04, "positionY": 0.06, "positionZ": -0.02, "rotationX": 44, "rotationY": -18, "rotationZ": 22, "scaleX": 1.28, "scaleY": 0.86, "scaleZ": 1.08, "cameraDistance": 2.8, "perspectiveStrength": 0.4, "minZ": -1.2, "maxZ": 1.45};
  if (sceneId === 'chaos' && target === 'wave' && input &&
      Object.entries(retiredChaosPose).every(([key,value]) => input[key] === value)) {
    return { ...DEFAULT_SPATIAL_TRANSFORM };
  }
  const legacy = sculptureLegacyPoses[sceneId]?.[target];
  if (input && legacy && Object.entries(normalizeTransform(legacy)).every(([key,value]) => input[key] === value)) {
    return normalizeTransform(getPublishedConfig().scenes?.[sceneId]?.[target]);
  }
  return normalizeTransform(input);
}

function saveConfig(config) {
  const normalized = normalizeConfig(config);
  productionSessionConfig = normalized;

  // Always save per-scene wave and particle poses to the established key.
  // No migration, clearing or reset is performed by this delivery.
  try {
    window.localStorage.setItem(
      SPATIAL_STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } catch (error) {
    console.warn("Unity 3D settings could not be persisted across reloads", error);
  }

  window.dispatchEvent(
    new Event(SPATIAL_CHANGE_EVENT)
  );
}

export function updateSceneSpatialTransform(
  sceneId,
  target,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    !validScene(sceneId) ||
    !TARGETS.includes(target)
  ) {
    return;
  }

  const config = loadSceneSpatialConfig();

  const current = getSceneSpatialTransform(
    sceneId,
    target,
    config
  );

  config.scenes[sceneId] = {
    ...(config.scenes[sceneId] || {}),

    [target]: normalizeTransform({
      ...current,
      ...patch,
    }),
  };

  saveConfig(config);
}

export function resetSceneSpatialTransform(
  sceneId,
  target
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    !validScene(sceneId) ||
    !TARGETS.includes(target)
  ) {
    return;
  }

  const config = loadSceneSpatialConfig();
  const published = getPublishedConfig();

  const existing = {
    ...(config.scenes[sceneId] || {}),
  };

  if (published.scenes?.[sceneId]?.[target]) {
    existing[target] = {
      ...published.scenes[sceneId][target],
    };
  } else {
    delete existing[target];
  }

  if (Object.keys(existing).length === 0) {
    delete config.scenes[sceneId];
  } else {
    config.scenes[sceneId] = existing;
  }

  saveConfig(config);
}

export function subscribeSceneSpatialSettings(
  callback
) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const onStorage = (event) => {
    if (
      event.key === SPATIAL_STORAGE_KEY ||
      event.key === null
    ) {
      callback();
    }
  };

  window.addEventListener(
    SPATIAL_CHANGE_EVENT,
    callback
  );

  window.addEventListener(
    "storage",
    onStorage
  );

  return () => {
    window.removeEventListener(
      SPATIAL_CHANGE_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}
