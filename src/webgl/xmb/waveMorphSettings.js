import { getSceneSettingsId } from "../../scenes/sceneRegistry";

import { SCULPTURES } from '../../scenes/sculptureCatalog.js';

export const WAVE_MORPH_KEY = "unity-wave-morph-v1";

export const WAVE_MORPH_EVENT = "unity-wave-morph-changed";

export const WAVE_SHAPES = [
  { id: "shockwave", label: "Layered shockwave" },
  { id: "classic", label: "Original PS3 wave" },
  { id: "helix", label: "Helical ribbon" },
  { id: "torus", label: "Toroidal surface" },
  { id: "fold", label: "Folded sheet" },
];

const DEFAULT = {
  shape: "classic",
  duration: 2.2,
};

let productionSession = {};

function normalize(value = {}) {
  const shape = WAVE_SHAPES.some(
    (item) => item.id === value.shape
  )
    ? value.shape
    : "classic";

  const seconds = Number(value.duration);

  const duration = Number.isFinite(seconds)
    ? Math.max(0.3, Math.min(8, seconds))
    : DEFAULT.duration;

  return { shape, duration };
}

function allSettings() {
  if (!import.meta.env.DEV) {
    return productionSession;
  }

  try {
    return (
      JSON.parse(
        localStorage.getItem(WAVE_MORPH_KEY) || "{}"
      ) || {}
    );
  } catch {
    return {};
  }
}

export function getSceneWaveMorph(
  sceneId = "foundation",
  defaultShape = sceneId === "chaos" ? "shockwave" : (SCULPTURES[sceneId]?.shape || "classic")
) {
  sceneId = getSceneSettingsId(sceneId);
  const saved = allSettings()[sceneId];
  // V5 Split Veil starts with the classic flowing XMB form;
  // but an existing saved choice (including classic) always wins.
  const fallback = WAVE_SHAPES.some((item) => item.id === defaultShape)
    ? defaultShape : "classic";
  return normalize(saved ?? { shape: fallback });
}

export function updateSceneWaveMorph(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  const current = allSettings();

  const updated = {
    ...current,

    [sceneId]: normalize({
      ...getSceneWaveMorph(sceneId, sceneId === "chaos" ? "shockwave" : (SCULPTURES[sceneId]?.shape || "classic")),
      ...patch,
    }),
  };

  if (import.meta.env.DEV) {
    localStorage.setItem(
      WAVE_MORPH_KEY,
      JSON.stringify(updated)
    );
  } else {
    productionSession = updated;
  }

  window.dispatchEvent(
    new Event(WAVE_MORPH_EVENT)
  );
}

export function resetSceneWaveMorph(
  sceneId = "foundation"
) {
  sceneId = getSceneSettingsId(sceneId);
  updateSceneWaveMorph(
    sceneId,
    { ...DEFAULT, shape: sceneId === "chaos" ? "shockwave" : (SCULPTURES[sceneId]?.shape || "classic") }
  );
}

export function subscribeWaveMorph(callback) {
  const onStorage = (event) => {
    if (
      event.key === WAVE_MORPH_KEY ||
      event.key === null
    ) {
      callback();
    }
  };

  window.addEventListener(
    WAVE_MORPH_EVENT,
    callback
  );

  window.addEventListener(
    "storage",
    onStorage
  );

  return () => {
    window.removeEventListener(
      WAVE_MORPH_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}
