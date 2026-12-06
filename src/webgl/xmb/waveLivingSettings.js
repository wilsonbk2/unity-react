import { getSceneSettingsId } from "../../scenes/sceneRegistry";

/*
 * XMB living geometry settings.
 *
 * Development uses localStorage.
 * Production uses temporary session values.
 */

export const WAVE_LIVING_STORAGE_KEY =
  "unity-xmb-living-v1";

export const WAVE_LIVING_EVENT =
  "unity-xmb-living-changed";

export const DEFAULT_LIVING_MOTION =
  Object.freeze({
    intensity: 1,
    speed: 1,
    detail: 1,
    breathing: 1,
  });

export const LIVING_LIMITS =
  Object.freeze({
    intensity: [0, 2.5],
    speed: [0, 3],
    detail: [0, 2],
    breathing: [0, 2],
  });

let session = {};

const clamp = (n, lo, hi) =>
  Math.max(lo, Math.min(hi, n));

function normalize(input = {}) {
  const out = {
    ...DEFAULT_LIVING_MOTION,
  };

  for (
    const [name, [lo, hi]] of
    Object.entries(LIVING_LIMITS)
  ) {
    const value = Number(input?.[name]);

    if (
      input?.[name] != null &&
      Number.isFinite(value)
    ) {
      out[name] = clamp(
        value,
        lo,
        hi
      );
    }
  }

  return out;
}

function read() {
  if (
    !import.meta.env.DEV ||
    typeof window === "undefined"
  ) {
    return session;
  }

  try {
    const value = JSON.parse(
      localStorage.getItem(
        WAVE_LIVING_STORAGE_KEY
      ) || "{}"
    );

    return (
      value &&
      typeof value === "object"
    )
      ? value
      : {};

  } catch {
    return {};
  }
}

export function getXMBLivingMotion(
  sceneId = "foundation"
) {
  sceneId = getSceneSettingsId(sceneId);
  return normalize(
    read()[sceneId]
  );
}

export function updateXMBLivingMotion(
  sceneId,
  patch
) {
  sceneId = getSceneSettingsId(sceneId);
  if (
    typeof window === "undefined"
  ) {
    return;
  }

  const updated = {
    ...read(),

    [sceneId]: normalize({
      ...getXMBLivingMotion(sceneId),
      ...patch,
    }),
  };

  if (import.meta.env.DEV) {
    localStorage.setItem(
      WAVE_LIVING_STORAGE_KEY,
      JSON.stringify(updated)
    );
  } else {
    session = updated;
  }

  window.dispatchEvent(
    new Event(WAVE_LIVING_EVENT)
  );
}

export function resetXMBLivingMotion(
  sceneId = "foundation"
) {
  sceneId = getSceneSettingsId(sceneId);
  updateXMBLivingMotion(
    sceneId,
    DEFAULT_LIVING_MOTION
  );
}

export function subscribeXMBLivingMotion(
  callback
) {
  if (
    typeof window === "undefined"
  ) {
    return () => {};
  }

  const onStorage = (event) => {
    if (
      event.key === WAVE_LIVING_STORAGE_KEY ||
      event.key === null
    ) {
      callback();
    }
  };

  window.addEventListener(
    WAVE_LIVING_EVENT,
    callback
  );

  window.addEventListener(
    "storage",
    onStorage
  );

  return () => {
    window.removeEventListener(
      WAVE_LIVING_EVENT,
      callback
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}
