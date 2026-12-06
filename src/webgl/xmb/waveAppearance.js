import { getSceneSettingsId, isSceneSettingsId } from "../../scenes/sceneRegistry";

/*
 * waveAppearance.js
 *
 * Unity XMB wave visual controls.
 *
 * Development: browser-persistent.
 * Production: temporary until refresh.
 * Supports published JSON defaults.
 */

import deployedDefaults from "../../scenes/backgroundDefaults.json";

export const WAVE_STORAGE_KEY =
  "unity-xmb-wave-appearance-v1";

export const WAVE_CHANGE_EVENT =
  "unity-xmb-wave-appearance-changed";

/*
 * Brighter white appearance.
 *
 * Soft glow is a shader edge treatment,
 * not a separate bloom/postprocessing pass.
 */
export const DEFAULT_WAVE_APPEARANCE = {
  color: "#FFFFFF",
  brightness: 1.6,
  opacity: 0.95,
  highlights: 0.7,
  glow: 0.35,
};

export const WAVE_APPEARANCE_LIMITS = {
  brightness: [0, 3],
  opacity: [0, 1],
  highlights: [0, 1],
  glow: [0, 1],
};

let productionSessionConfig = null;

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validScene(sceneId) {
  return isSceneSettingsId(sceneId);
}

function normalizeColor(color, fallback) {
  return typeof color === "string" &&
    /^#[0-9a-f]{6}$/i.test(color)
    ? color.toUpperCase()
    : fallback;
}

function normalizeAppearance(source, defaults) {
  const input = isObject(source) ? source : {};

  const result = {
    ...defaults,
    color: normalizeColor(
      input.color,
      defaults.color
    ),
  };

  for (const [key, [min, max]] of Object.entries(
    WAVE_APPEARANCE_LIMITS
  )) {
    if (
      input[key] === undefined ||
      input[key] === null
    ) {
      continue;
    }

    const value = Number(input[key]);

    if (Number.isFinite(value)) {
      result[key] = Math.max(
        min,
        Math.min(max, value)
      );
    }
  }

  return result;
}

function normalizeConfig(value) {
  const source = isObject(value) ? value : {};
  const scenes = {};

  if (isObject(source.scenes)) {
    for (const [sceneId, settings] of Object.entries(
      source.scenes
    )) {
      if (validScene(sceneId)) {
        scenes[sceneId] = normalizeAppearance(
          settings,
          DEFAULT_WAVE_APPEARANCE
        );
      }
    }
  }

  return { scenes };
}

function getPublishedConfig() {
  return normalizeConfig(
    deployedDefaults?.settings?.[WAVE_STORAGE_KEY]
  );
}

export function loadWaveAppearanceConfig() {
  if (!import.meta.env.DEV) {
    return normalizeConfig(
      productionSessionConfig ??
        getPublishedConfig()
    );
  }

  const published = getPublishedConfig();

  if (typeof window === "undefined") {
    return published;
  }

  try {
    const raw = window.localStorage.getItem(
      WAVE_STORAGE_KEY
    );

    if (!raw) return published;

    const saved = normalizeConfig(
      JSON.parse(raw)
    );

    return {
      scenes: {
        ...published.scenes,
        ...saved.scenes,
      },
    };
  } catch {
    return published;
  }
}

export function getSceneWaveAppearance(
  sceneId,
  config = loadWaveAppearanceConfig()
) {
  sceneId = getSceneSettingsId(sceneId);
  // New Opening uses the authentic spline shader with an understated
  // translucent tint. Never change Foundation's default white PS3 look.
  const defaults = sceneId === "home" ? {
    ...DEFAULT_WAVE_APPEARANCE,
    color: "#91BBF5",
    brightness: 1.10,
    opacity: 0.52,
    highlights: 0.58,
    glow: 0.32,
  } : sceneId === "chaos" ? { ...DEFAULT_WAVE_APPEARANCE, color: "#63C9FF", brightness: 1.8, opacity: 0.78, glow: 0.55 } : DEFAULT_WAVE_APPEARANCE;
  return normalizeAppearance(
    config.scenes?.[sceneId],
    defaults
  );
}

function saveConfig(config) {
  const normalized = normalizeConfig(config);

  if (import.meta.env.DEV) {
    window.localStorage.setItem(
      WAVE_STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } else {
    productionSessionConfig = normalized;
  }

  window.dispatchEvent(
    new Event(WAVE_CHANGE_EVENT)
  );
}

export function overrideSceneWaveAppearance(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) return;

  const config = loadWaveAppearanceConfig();

  config.scenes[sceneId] = normalizeAppearance(
    patch,
    getSceneWaveAppearance(sceneId, config)
  );

  saveConfig(config);
}

export function resetSceneWaveAppearance(sceneId) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) return;

  const config = loadWaveAppearanceConfig();
  const published = getPublishedConfig();

  if (published.scenes[sceneId]) {
    config.scenes[sceneId] = {
      ...published.scenes[sceneId],
    };
  } else {
    delete config.scenes[sceneId];
  }

  saveConfig(config);
}

export function subscribeWaveAppearance(callback) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const onStorage = (event) => {
    if (
      event.key === WAVE_STORAGE_KEY ||
      event.key === null
    ) {
      callback();
    }
  };

  window.addEventListener(
    WAVE_CHANGE_EVENT,
    callback
  );

  window.addEventListener(
    "storage",
    onStorage
  );

  return () => {
    window.removeEventListener(
      WAVE_CHANGE_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}
