/**
 * Unity Phase 5 / Delivery 4 — deterministic choreography core.
 * Pure, renderer-independent ESM. Does NOT create a canvas, RAF, or storage keys.
 * Existing 3D editor values stay authoritative: output consists of animation
 * offsets, not replacement scene settings.
 *
 * Timeline:
 *   { durationMs: 4000, tracks: [
 *      { channel:'particles', property:'rotationY', keyframes:[
 *          {at:0, value:0}, {at:1, value:45, ease:'inOutCubic'}] }
 *   ]}
 *
 * A caller chooses how to map channels/properties into its current shader
 * uniforms / spatial adapter; no automatic modifications to Foundation.
 */

const EASING = Object.freeze({
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2,
  outCubic: (t) => 1 - ((1 - t) ** 3),
  inCubic: (t) => t * t * t,
});
const CHANNELS = new Set(['particles', 'wave', 'camera', 'atmosphere']);
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const finite = (x) => typeof x === 'number' && Number.isFinite(x);

/** Always return new objects, never modify the supplied editor/source config. */
export function validateChoreography(timeline) {
  if (!timeline || !finite(timeline.durationMs) || timeline.durationMs <= 0 ||
      !Array.isArray(timeline.tracks)) {
    throw new Error('Choreography needs durationMs > 0 and an array of tracks');
  }
  const unique = new Set();
  for (const track of timeline.tracks) {
    if (!track || !CHANNELS.has(track.channel) || typeof track.property !== 'string' ||
        !/^[a-zA-Z][a-zA-Z0-9]*$/.test(track.property) || BAD_KEYS.has(track.property)) {
      throw new Error('Invalid choreography channel/property');
    }
    const key = `${track.channel}.${track.property}`;
    if (unique.has(key)) throw new Error(`Duplicate choreography track: ${key}`);
    unique.add(key);
    if (!Array.isArray(track.keyframes) || track.keyframes.length < 2) {
      throw new Error(`${key}: at least two keyframes required`);
    }
    let previous = -1;
    for (const k of track.keyframes) {
      if (!k || !finite(k.at) || k.at < 0 || k.at > 1 || k.at <= previous ||
          !finite(k.value) || (k.ease && !Object.hasOwn(EASING, k.ease))) {
        throw new Error(`${key}: bad keyframe (at 0..1 ascending; finite value)`);
      }
      previous = k.at;
    }
    if (track.keyframes[0].at !== 0 || track.keyframes.at(-1).at !== 1) {
      throw new Error(`${key}: keyframes must span 0..1`);
    }
  }
  return timeline;
}

/** Sample offset values for independent particles/wave/camera/atmosphere. */
export function sampleChoreography(timeline, progress, { reducedMotion = false } = {}) {
  validateChoreography(timeline);
  const t = reducedMotion ? 1 : clamp01(finite(progress) ? progress : 0);
  const channels = { particles: {}, wave: {}, camera: {}, atmosphere: {} };
  for (const track of timeline.tracks) {
    const keys = track.keyframes;
    let value = keys.at(-1).value;
    if (t <= keys[0].at) value = keys[0].value;
    else {
      for (let i = 1; i < keys.length; i++) {
        if (t <= keys[i].at) {
          const a = keys[i - 1];
          const b = keys[i];
          const s = (t - a.at) / (b.at - a.at);
          const eased = EASING[b.ease || 'smooth'](s);
          value = a.value + (b.value - a.value) * eased;
          break;
        }
      }
    }
    channels[track.channel][track.property] = value;
  }
  return channels;
}

/** Renderer-facing state for a scene clip. No implicit loop or side effects. */
export function sampleSceneFrame(timeline, elapsedMs, options = {}) {
  if (!finite(elapsedMs)) throw new Error('elapsedMs must be finite');
  const duration = validateChoreography(timeline).durationMs;
  const loop = Boolean(options.loop);
  const progress = options.reducedMotion ? 1 : (
    loop ? (((elapsedMs % duration) + duration) % duration) / duration : clamp01(elapsedMs / duration)
  );
  return { progress, elapsedMs, offsets: sampleChoreography(timeline, progress, options) };
}

/**
 * Transition weights are deterministic and independent of the renderer.
 * Camera zoom and world scale are OFFSET suggestions, not replacements.
 * Caller must decide whether both scenes can actually render simultaneously.
 */
export function sampleSceneTransition(progress, {
  easing = 'inOutCubic',
  travel = 0.3,
  reducedMotion = false,
} = {}) {
  if (!Object.hasOwn(EASING, easing) || !finite(travel)) throw new Error('Invalid transition settings');
  const p = reducedMotion ? 1 : clamp01(finite(progress) ? progress : 0);
  const t = EASING[easing](p);
  return {
    progress: t,
    outgoingOpacity: 1 - t,
    incomingOpacity: t,
    outgoingCameraZ: -travel * t,
    incomingCameraZ: travel * (1 - t),
  };
}

/**
 * Animation runtime has no RAF. Call tick(timestampMs) from the existing
 * shared render coordinator. Pause when hidden; resume without time jumps.
 */
export function createChoreographyClock({ reducedMotion = false } = {}) {
  let timeline = null;
  let startedAt = null;
  let pauseAt = null;
  let pausedMs = 0;
  let loop = false;
  let lastTime = null;
  function setTimeline(next, { looping = false } = {}) {
    timeline = validateChoreography(next);
    startedAt = null;
    pauseAt = null;
    pausedMs = 0;
    lastTime = null;
    loop = Boolean(looping);
  }
  function tick(nowMs) {
    if (!finite(nowMs)) throw new Error('tick needs a finite timestamp');
    if (!timeline) return null;
    if (lastTime !== null && nowMs < lastTime) throw new Error('Time cannot run backwards');
    lastTime = nowMs;
    if (startedAt === null) startedAt = nowMs;
    const effective = pauseAt === null ? nowMs : pauseAt;
    return sampleSceneFrame(timeline, Math.max(0, effective - startedAt - pausedMs),
      { loop, reducedMotion });
  }
  function pause(nowMs) {
    if (!finite(nowMs)) throw new Error('pause needs a finite timestamp');
    if (lastTime !== null && nowMs < lastTime) throw new Error('Time cannot run backwards');
    if (pauseAt === null && startedAt !== null) pauseAt = nowMs;
  }
  function resume(nowMs) {
    if (!finite(nowMs)) throw new Error('resume needs a finite timestamp');
    if (pauseAt !== null) {
      if (lastTime !== null && nowMs < lastTime) throw new Error('Time cannot run backwards');
      if (nowMs < pauseAt) throw new Error('resume must follow pause');
      pausedMs += nowMs - pauseAt;
      pauseAt = null;
    }
  }
  return { setTimeline, tick, pause, resume, stop() {
    timeline = null; startedAt = null; pauseAt = null; pausedMs = 0; lastTime = null;
  }};
}

/**
 * Explicit opt-in to animation offsets. Missing channels and properties leave
 * the original values alone. No storage/serialization side effects.
 * (Do not use for opacity: opacity should be multiplied separately if needed.)
 */
export function addSpatialOffsets(base, offsets = {}) {
  if (!base || typeof base !== 'object' || Array.isArray(base)) {
    throw new Error('base spatial transform must be an object');
  }
  const merged = { ...base };
  for (const [key, delta] of Object.entries(offsets)) {
    if (BAD_KEYS.has(key) || !finite(delta) || !finite(base[key])) continue;
    merged[key] = base[key] + delta;
  }
  return merged;
}
