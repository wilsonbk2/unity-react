import { getSceneSettingsId, isSceneSettingsId } from "../../scenes/sceneRegistry";

/*
 * xmbGradientPresets.js
 *
 * UNITY — XMB Gradient Configuration
 *
 * Development:
 *   - Local edits persist in localStorage
 *   - Export/import remains available
 *
 * Production:
 *   - Published JSON provides the defaults
 *   - Visitor edits remain in memory only
 *   - Refresh restores published defaults
 *
 * Includes:
 *   - 7 custom XMB gradient presets
 *   - 24 PS3 monthly day/night presets
 *   - Per-scene RGB and multiplier controls
 *   - Original monthly colors and angles
 */


import {
  GRADIENT_PRESETS,
} from "./gradientPresets";

import deployedDefaults from
  "../../scenes/backgroundDefaults.json";

/* ============================================================
   CUSTOM XMB PRESETS
============================================================ */

const BASE_XMB_PRESETS = {
  "xmb-classic": {
    name: "Original XMB Blue",
    colorR: 37,
    colorG: 89,
    colorB: 179,
    gradientTopMul: 0.09,
    gradientBotMul: 0.62,
  },

  midnight: {
    name: "Midnight Blue",
    colorR: 38,
    colorG: 63,
    colorB: 103,
    gradientTopMul: 0.07,
    gradientBotMul: 0.55,
  },

  "deep-ocean": {
    name: "Deep Ocean",
    colorR: 32,
    colorG: 110,
    colorB: 145,
    gradientTopMul: 0.08,
    gradientBotMul: 0.62,
  },

  "steel-blue": {
    name: "Steel Blue",
    colorR: 70,
    colorG: 125,
    colorB: 162,
    gradientTopMul: 0.07,
    gradientBotMul: 0.52,
  },

  "teal-glow": {
    name: "Teal Glow",
    colorR: 25,
    colorG: 157,
    colorB: 150,
    gradientTopMul: 0.07,
    gradientBotMul: 0.70,
  },

  "violet-depth": {
    name: "Violet Depth",
    colorR: 121,
    colorG: 72,
    colorB: 182,
    gradientTopMul: 0.08,
    gradientBotMul: 0.62,
  },

  "warm-horizon": {
    name: "Warm Horizon",
    colorR: 183,
    colorG: 88,
    colorB: 103,
    gradientTopMul: 0.07,
    gradientBotMul: 0.60,
  },
};

/* ============================================================
   ORIGINAL MONTHLY PRESETS
============================================================ */

const MONTHLY_TOP_DEFAULT = 0.09;
const MONTHLY_BOTTOM_DEFAULT = 0.62;

const MONTHLY_XMB_PRESETS = Object.fromEntries(
  Object.entries(GRADIENT_PRESETS)
    .filter(([id]) => id.startsWith("ps3-"))
    .map(([id, preset]) => [
      id,
      {
        name: preset.name,
        mode: "monthly",

        originalTop: preset.top,
        originalBottom: preset.bottom,
        originalAngle: preset.angle,

        colorR: 255,
        colorG: 255,
        colorB: 255,

        gradientTopMul: MONTHLY_TOP_DEFAULT,
        gradientBotMul: MONTHLY_BOTTOM_DEFAULT,
      },
    ])
);

export const XMB_GRADIENT_PRESETS = {
  ...BASE_XMB_PRESETS,
  ...MONTHLY_XMB_PRESETS,
};

/* ============================================================
   BUILT-IN SCENE PRESET ASSIGNMENTS
============================================================ */

export const DEFAULT_SCENE_XMB_PRESETS = {
  home: "midnight",
  chaos: "steel-blue",
  foundation: "xmb-classic",
  database: "deep-ocean",
  etl: "teal-glow",
  application: "steel-blue",
  evolution: "violet-depth",
};

/* ============================================================
   CONFIGURATION
============================================================ */

const STORAGE_KEY =
  "unity-xmb-gradient-settings-v1";

const CHANGE_EVENT =
  "unity-scene-gradients-changed";

const IS_DEVELOPMENT = import.meta.env.DEV;

const NUMERIC_LIMITS = {
  colorR: [0, 255],
  colorG: [0, 255],
  colorB: [0, 255],

  gradientTopMul: [0, 0.3],
  gradientBotMul: [0.2, 1.2],
};

/*
 * Production visitor edits are held here only.
 *
 * This variable survives React re-renders
 * but resets on a full page reload.
 *
 * It is never written to localStorage.
 */
let productionSessionConfig = null;

/* ============================================================
   HELPERS
============================================================ */

const hasOwn = (object, key) =>
  Object.prototype.hasOwnProperty.call(
    object,
    key
  );

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validScene(sceneId) {
  return isSceneSettingsId(sceneId);
}

function normalizeValue(key, value, fallback) {
  const limits = NUMERIC_LIMITS[key];

  if (value == null || !limits) {
    return fallback;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  const result = clamp(
    number,
    limits[0],
    limits[1]
  );

  return key.startsWith("color")
    ? Math.round(result)
    : result;
}

/*
 * Clone configuration values so we never
 * mutate the imported JSON or shared objects.
 */
function normalizeConfig(source) {
  const value = isPlainObject(source)
    ? source
    : {};

  const assignments =
    isPlainObject(value.assignments)
      ? { ...value.assignments }
      : {};

  const overrides = {};

  if (isPlainObject(value.overrides)) {
    for (const [sceneId, patch] of
      Object.entries(value.overrides)) {
      if (isPlainObject(patch)) {
        overrides[sceneId] = { ...patch };
      }
    }
  }

  return {
    assignments,
    overrides,
  };
}

/* ============================================================
   PUBLISHED DEFAULTS
============================================================ */

/*
 * These settings are bundled into the
 * production JavaScript during the Vite build.
 *
 * Visitors receive these settings when
 * they open the website.
 */
function getPublishedConfig() {
  return normalizeConfig(
    deployedDefaults?.settings?.[STORAGE_KEY]
  );
}

/* ============================================================
   LOAD CONFIGURATION
============================================================ */

export function loadXMBGradientConfig() {
  /*
   * PRODUCTION:
   *
   * Never read localStorage.
   *
   * Start with the published JSON defaults.
   * Use temporary in-memory edits if the
   * visitor has changed something this session.
   */
  if (!IS_DEVELOPMENT) {
    return productionSessionConfig
      ? normalizeConfig(productionSessionConfig)
      : getPublishedConfig();
  }

  /*
   * DEVELOPMENT:
   *
   * Saved browser edits take precedence
   * over the published JSON defaults.
   */
  if (typeof window === "undefined") {
    return getPublishedConfig();
  }

  try {
    const stored = window.localStorage.getItem(
      STORAGE_KEY
    );

    if (!stored) {
      return getPublishedConfig();
    }

    return normalizeConfig(
      JSON.parse(stored)
    );
  } catch {
    return getPublishedConfig();
  }
}

/* ============================================================
   SAVE CONFIGURATION
============================================================ */

function saveConfig(config) {
  const normalized = normalizeConfig(config);

  if (IS_DEVELOPMENT) {
    /*
     * Development saves are permanent
     * in this browser until cleared.
     */
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } else {
    /*
     * Production saves are temporary.
     *
     * No database, localStorage, or
     * GitHub write is performed.
     */
    productionSessionConfig = normalized;
  }

  /*
   * Existing background subscribers
   * refresh when configuration changes.
   */
  window.dispatchEvent(
    new Event(CHANGE_EVENT)
  );
}

/* ============================================================
   RESOLVE SCENE SETTINGS
============================================================ */

export function getSceneXMBSettings(
  sceneId,
  config = loadXMBGradientConfig()
) {
  sceneId = getSceneSettingsId(sceneId);
  const id = validScene(sceneId)
    ? sceneId
    : "home";

  const requestedId =
    config.assignments?.[id] ||
    DEFAULT_SCENE_XMB_PRESETS[id] ||
    "xmb-classic";

  const presetId = hasOwn(
    XMB_GRADIENT_PRESETS,
    requestedId
  )
    ? requestedId
    : "xmb-classic";

  const preset = XMB_GRADIENT_PRESETS[presetId];

  const overrides =
    config.overrides?.[id] || {};

  const settings = {
    presetId,
    name: preset.name,
    mode: preset.mode || "xmb",
  };

  /*
   * Preserve source color endpoints and
   * gradient angle for monthly presets.
   */
  if (settings.mode === "monthly") {
    settings.originalTop =
      preset.originalTop;

    settings.originalBottom =
      preset.originalBottom;

    settings.originalAngle =
      preset.originalAngle;
  }

  for (const key of Object.keys(NUMERIC_LIMITS)) {
    settings[key] = normalizeValue(
      key,
      overrides[key] ?? preset[key],
      preset[key]
    );
  }

  return settings;
}

/* ============================================================
   COLOR HELPERS
============================================================ */

function channelToHex(value) {
  return clamp(
    Math.round(value),
    0,
    255
  )
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    channelToHex(r) +
    channelToHex(g) +
    channelToHex(b)
  );
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

/* ============================================================
   MONTHLY GRADIENT ADJUSTMENT
============================================================ */

function adjustMonthlyColor(
  hex,
  settings,
  brightness
) {
  const [r, g, b] = hexToRgb(hex);

  return rgbToHex(
    r *
      (settings.colorR / 255) *
      brightness,

    g *
      (settings.colorG / 255) *
      brightness,

    b *
      (settings.colorB / 255) *
      brightness
  );
}

/* ============================================================
   WEBGL GRADIENT ADAPTER
============================================================ */

export function getSceneGradient(
  sceneId,
  config = loadXMBGradientConfig()
) {
  const settings = getSceneXMBSettings(
    sceneId,
    config
  );

  /*
   * Monthly mode uses its original
   * gradient endpoints and angle.
   */
  
if (settings.mode === "monthly") {
  /*
   * Preserve the original monthly endpoints
   * when the sliders are at their defaults.
   */
  const topBrightness =
    settings.gradientTopMul /
    MONTHLY_TOP_DEFAULT;

  const bottomBrightness =
    settings.gradientBotMul /
    MONTHLY_BOTTOM_DEFAULT;

  /*
   * Some original night presets have a
   * completely black bottom endpoint.
   *
   * Multiplying black by any amount still
   * produces black.
   *
   * To give the slider useful behavior,
   * increasing the multiplier introduces
   * a restrained amount of the original
   * starting color into the bottom endpoint.
   */
  const [br, bg, bb] = hexToRgb(
    settings.originalBottom
  );

  const [tr, tg, tb] = hexToRgb(
    settings.originalTop
  );

  const addedLight = Math.max(
    0,
    settings.gradientBotMul -
      MONTHLY_BOTTOM_DEFAULT
  ) * 0.65;

  const bottom = rgbToHex(
    (
      br * bottomBrightness +
      tr * addedLight
    ) * (settings.colorR / 255),

    (
      bg * bottomBrightness +
      tg * addedLight
    ) * (settings.colorG / 255),

    (
      bb * bottomBrightness +
      tb * addedLight
    ) * (settings.colorB / 255)
  );

  /*
   * Also reshape the gradient distribution.
   *
   * Raising the bottom multiplier extends
   * the top color farther down the screen.
   *
   * Lowering it makes the bottom color
   * arrive earlier.
   *
   * This ensures that even gradients ending
   * in black respond in both directions.
   *
   * At the original default (0.62), the
   * balance is zero, retaining the original
   * monthly gradient distribution.
   */
  const balance = Math.max(
    -1,
    Math.min(
      1,
      (
        settings.gradientBotMul -
        MONTHLY_BOTTOM_DEFAULT
      ) / 0.58
    )
  );

  return {
    name: settings.name,

    top: adjustMonthlyColor(
      settings.originalTop,
      settings,
      topBrightness
    ),

    bottom,

    angle: settings.originalAngle,
    intensity: 1,

    // Read by our improved WebGL renderer.
    balance,
  };
}


  /*
   * Classic XMB RGB/multiplier mode.
   */
  return {
    name: settings.name,

    top: rgbToHex(
      settings.colorR *
        settings.gradientTopMul,

      settings.colorG *
        settings.gradientTopMul,

      settings.colorB *
        settings.gradientTopMul * 1.2
    ),

    bottom: rgbToHex(
      settings.colorR *
        settings.gradientBotMul,

      settings.colorG *
        settings.gradientBotMul,

      settings.colorB *
        settings.gradientBotMul
    ),

    angle: 90,
    intensity: 1,
  };
}

/* ============================================================
   SELECT A PRESET
============================================================ */

export function assignXMBPreset(
  sceneId,
  presetId
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    !validScene(sceneId) ||
    !hasOwn(XMB_GRADIENT_PRESETS, presetId)
  ) {
    throw new Error(
      "Invalid XMB gradient assignment."
    );
  }

  const config = loadXMBGradientConfig();

  config.assignments[sceneId] = presetId;

  /*
   * Selecting a preset restores
   * that preset's slider defaults.
   */
  delete config.overrides[sceneId];

  saveConfig(config);
}

/* ============================================================
   UPDATE RGB / MULTIPLIERS
============================================================ */

export function overrideXMBSettings(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) {
    throw new Error("Invalid scene.");
  }

  const config = loadXMBGradientConfig();

  const current = getSceneXMBSettings(
    sceneId,
    config
  );

  const next = {
    ...(config.overrides[sceneId] || {}),
  };

  for (const key of Object.keys(NUMERIC_LIMITS)) {
    if (hasOwn(patch, key)) {
      next[key] = normalizeValue(
        key,
        patch[key],
        current[key]
      );
    }
  }

  config.overrides[sceneId] = next;

  saveConfig(config);
}

/* ============================================================
   RESET A SCENE
============================================================ */

/*
 * Restore this scene to the published JSON
 * default, not merely its original built-in
 * preset.
 *
 * This is important when a deployed scene
 * uses custom multipliers or RGB values.
 */
export function resetXMBScene(sceneId) {
  sceneId = getSceneSettingsId(sceneId);
  if (!validScene(sceneId)) {
    return;
  }

  const config = loadXMBGradientConfig();
  const published = getPublishedConfig();

  if (hasOwn(published.assignments, sceneId)) {
    config.assignments[sceneId] =
      published.assignments[sceneId];
  } else {
    delete config.assignments[sceneId];
  }

  if (hasOwn(published.overrides, sceneId)) {
    config.overrides[sceneId] = {
      ...published.overrides[sceneId],
    };
  } else {
    delete config.overrides[sceneId];
  }

  saveConfig(config);
}
