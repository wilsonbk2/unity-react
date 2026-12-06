
/*
 * particleStreamMotion.js
 *
 * Separate live motion settings for the two
 * Foundation structural particle streams.
 *
 * All multipliers default to 1.
 * Phase defaults to 0.
 */

export const FOUNDATION_STREAM_MOTION_KEY =
  "unity-foundation-stream-motion-v1";

export const FOUNDATION_STREAM_MOTION_EVENT =
  "unity-foundation-stream-motion-changed";

export const DEFAULT_STREAM_MOTION = Object.freeze({
  speed: 1,
  amplitude: 1,
  oscillation: 1,
  sineFrequency: 1,
  cosineFrequency: 1,
  phase: 0,
  formationSize: 1,
});

export const STREAM_LIMITS = Object.freeze({
  speed: [0, 4],
  amplitude: [0, 3],
  oscillation: [0, 3],
  sineFrequency: [0.1, 4],
  cosineFrequency: [0.1, 4],
  phase: [-6.28, 6.28],
  formationSize: [0.25, 2.5],
});

function normalize(raw = {}) {
  const result = {};

  for (
    const [key, fallback] of
    Object.entries(DEFAULT_STREAM_MOTION)
  ) {
    const number = Number(raw?.[key]);
    const [min, max] = STREAM_LIMITS[key];

    result[key] = Number.isFinite(number)
      ? Math.max(min, Math.min(max, number))
      : fallback;
  }

  return result;
}

function read() {
  let saved = {};

  try {
    saved = JSON.parse(
      localStorage.getItem(
        FOUNDATION_STREAM_MOTION_KEY
      ) || "{}"
    );
  } catch {
    saved = {};
  }

  return {
    main: normalize(saved.main),
    secondary: normalize(saved.secondary),
  };
}

/*
 * Cache values so the Foundation animation
 * does not repeatedly parse localStorage for
 * thousands of particles every frame.
 */

let cache = null;

function current() {
  if (!cache) {
    cache = read();
  }

  return cache;
}

export function getStreamMotion(stream) {
  const key =
    stream === "secondary"
      ? "secondary"
      : "main";

  return current()[key];
}

export function getAllStreamMotion() {
  const data = current();

  return {
    main: { ...data.main },
    secondary: { ...data.secondary },
  };
}

function publish(data) {
  cache = data;

  localStorage.setItem(
    FOUNDATION_STREAM_MOTION_KEY,
    JSON.stringify(data)
  );

  window.dispatchEvent(
    new Event(FOUNDATION_STREAM_MOTION_EVENT)
  );
}

export function updateStreamMotion(
  stream,
  patch
) {
  const key =
    stream === "secondary"
      ? "secondary"
      : "main";

  const before = current();

  publish({
    ...before,
    [key]: normalize({
      ...before[key],
      ...patch,
    }),
  });
}

export function resetStreamMotion(stream) {
  const key =
    stream === "secondary"
      ? "secondary"
      : "main";

  publish({
    ...current(),
    [key]: { ...DEFAULT_STREAM_MOTION },
  });
}

export function subscribeStreamMotion(callback) {
  const notify = () =>
    callback(getAllStreamMotion());

  window.addEventListener(
    FOUNDATION_STREAM_MOTION_EVENT,
    notify
  );

  const onStorage = (event) => {
    if (
      event.key !==
      FOUNDATION_STREAM_MOTION_KEY
    ) {
      return;
    }

    cache = null;
    notify();
  };

  window.addEventListener(
    "storage",
    onStorage
  );

  return () => {
    window.removeEventListener(
      FOUNDATION_STREAM_MOTION_EVENT,
      notify
    );

    window.removeEventListener(
      "storage",
      onStorage
    );
  };
}

export function refreshStreamMotion() {
  cache = null;

  window.dispatchEvent(
    new Event(FOUNDATION_STREAM_MOTION_EVENT)
  );
}
