import { getSceneSettingsId, isSceneSettingsId } from "../../scenes/sceneRegistry";

/*
 * particleAppearance.js
 *
 * Independent particle appearance for each scene.
 *
 * Development: saved to localStorage.
 * Production: temporary edits until refresh.
 */

import deployedDefaults from "../../scenes/backgroundDefaults.json";

export const PARTICLE_STORAGE_KEY =
  "unity-particle-appearance-v1";

export const PARTICLE_CHANGE_EVENT =
  "unity-particle-appearance-changed";

export const DEFAULT_PARTICLE_APPEARANCE = {
  color: "#075EAA",
  accentColor: "#F47735",
  brightness: 1,
  glow: 1,
  pointSize: 4,
  opacity: 0.5,
  pointerStrength: 1,
  particleCount: 20000,
};

export const PARTICLE_APPEARANCE_LIMITS = {
  brightness: [0, 2],
  glow: [0, 2],
  pointSize: [0.5, 10],
  opacity: [0, 1],
  pointerStrength: [0, 3],
  particleCount: [1000, 50000],
};

let productionConfig = null;

const isObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const validScene = (id) =>
  isSceneSettingsId(id);

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

function normalizeAppearance(
  source,
  defaults = DEFAULT_PARTICLE_APPEARANCE
) {
  const input = isObject(source) ? source : {};
  const result = { ...defaults };

  for (const key of ["color", "accentColor"]) {
    if (
      typeof input[key] === "string" &&
      /^#[0-9a-f]{6}$/i.test(input[key])
    ) {
      result[key] = input[key].toUpperCase();
    }
  }

  for (const [key, limits] of Object.entries(
    PARTICLE_APPEARANCE_LIMITS
  )) {
    if (input[key] == null) continue;

    const value = Number(input[key]);

    if (Number.isFinite(value)) {
      result[key] = clamp(
        value,
        limits[0],
        limits[1]
      );
    }
  }

  result.particleCount =
    Math.round(result.particleCount / 1000) * 1000;

  return result;
}

function normalizeConfig(source) {
  const input = isObject(source) ? source : {};
  const scenes = {};

  if (isObject(input.scenes)) {
    for (const [id, values] of Object.entries(
      input.scenes
    )) {
      if (validScene(id)) {
        scenes[id] = normalizeAppearance(values);
      }
    }
  }

  return { scenes };
}

function getPublishedConfig() {
  return normalizeConfig(
    deployedDefaults?.settings?.[
      PARTICLE_STORAGE_KEY
    ]
  );
}

export function loadParticleAppearanceConfig() {
  const published = getPublishedConfig();

  if (!import.meta.env.DEV) {
    return productionConfig
      ? normalizeConfig(productionConfig)
      : published;
  }

  try {
    const stored = localStorage.getItem(
      PARTICLE_STORAGE_KEY
    );

    if (!stored) return published;

    const saved = normalizeConfig(
      JSON.parse(stored)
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

export function getSceneParticleAppearance(
  sceneId,
  config = loadParticleAppearanceConfig()
) {
  sceneId = getSceneSettingsId(sceneId);
  return normalizeAppearance(
    config.scenes?.[sceneId]
  );
}

function saveConfig(config) {
  const normalized = normalizeConfig(config);

  if (import.meta.env.DEV) {
    localStorage.setItem(
      PARTICLE_STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } else {
    productionConfig = normalized;
  }

  window.dispatchEvent(
    new Event(PARTICLE_CHANGE_EVENT)
  );
}

export function overrideSceneParticleAppearance(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) return;

  const config = loadParticleAppearanceConfig();

  config.scenes[sceneId] = normalizeAppearance({
    ...getSceneParticleAppearance(sceneId, config),
    ...patch,
  });

  saveConfig(config);
}

export function resetSceneParticleAppearance(
  sceneId
) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) return;

  const config = loadParticleAppearanceConfig();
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

export function subscribeParticleAppearance(
  callback
) {
  const onStorage = (event) => {
    if (
      event.key === PARTICLE_STORAGE_KEY ||
      event.key === null
    ) {
      callback();
    }
  };

  window.addEventListener(
    PARTICLE_CHANGE_EVENT,
    callback
  );

  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(
      PARTICLE_CHANGE_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}

export function hexToParticleRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}
