/**
 * Delivery 4 bridge — no GPU ownership or independent animation loop.
 * Uses the single SceneRuntime.time value (seconds) and returns additive
 * shader offsets. Zero-in/zero-out timelines preserve existing scene edits.
 * Opt-in only: invoked by UnifiedUnityScene when ?unity4=preview is present.
 */
import { createChoreographyClock, sampleSceneTransition, addSpatialOffsets } from './SceneChoreography.js';
import { SCENE_CHOREOGRAPHY_PREVIEWS } from './choreographyPreviewClips.js';

const EMPTY = Object.freeze({ particles: {}, wave: {}, camera: {}, atmosphere: {} });
const DURATION_MS = 850;
const isNumeric = value => typeof value === 'number' && Number.isFinite(value);
const emptyOffsets = () => ({ particles: {}, wave: {}, camera: {}, atmosphere: {} });

export function blendOffsets(from, to, t) {
  const p = Math.max(0, Math.min(1, t));
  const mixed = emptyOffsets();
  for (const channel of Object.keys(mixed)) {
    const previous = from?.[channel] || {};
    const current = to?.[channel] || {};
    for (const key of new Set([...Object.keys(previous), ...Object.keys(current)])) {
      const a = isNumeric(previous[key]) ? previous[key] : 0;
      const b = isNumeric(current[key]) ? current[key] : 0;
      mixed[channel][key] = a + (b - a) * p;
    }
  }
  return mixed;
}

export function createDelivery4Bridge({ reducedMotion = false } = {}) {
  const clock = createChoreographyClock({ reducedMotion });
  let sceneId = null;
  let last = EMPTY;
  let exitOffsets = EMPTY;
  let handoffStart = 0;
  let active = false;

  function tick(nextScene, timeSeconds) {
    if (!isNumeric(timeSeconds)) throw new Error('Delivery 4 requires finite shared runtime time');
    const now = Math.max(0, timeSeconds * 1000);
    if (nextScene !== sceneId) {
      if (!Object.hasOwn(SCENE_CHOREOGRAPHY_PREVIEWS, nextScene)) {
        throw new Error(`Delivery 4: unknown scene ${nextScene}`);
      }
      exitOffsets = last;
      sceneId = nextScene;
      handoffStart = now;
      active = true;
      clock.setTimeline(SCENE_CHOREOGRAPHY_PREVIEWS[sceneId], { looping: true });
    }
    const frame = clock.tick(now);
    const incoming = frame?.offsets || EMPTY;
    if (reducedMotion) {
      last = EMPTY;
      return { offsets: last, transition: sampleSceneTransition(1, { reducedMotion: true }) };
    }
    const t = active ? Math.min(1, (now - handoffStart) / DURATION_MS) : 1;
    const transition = sampleSceneTransition(t, { travel: 0.16 });
    let result = active ? blendOffsets(exitOffsets, incoming, transition.progress) : incoming;
    if (active) {
      // Shared camera push/pull is zero at both endpoints, avoiding a jump.
      result = {
        ...result,
        camera: {
          ...result.camera,
          cameraDistance: (result.camera.cameraDistance || 0) + Math.sin(Math.PI * t) * 0.16,
        },
      };
      if (t >= 1) active = false;
    }
    last = result;
    return { offsets: result, transition };
  }

  function stop() { clock.stop(); sceneId = null; last = EMPTY; active = false; }
  return { tick, stop };
}

/** Separate additive transforms preserve all existing editor settings. */
export function composeSpatial(base, ownOffsets = {}, cameraOffsets = {}) {
  return addSpatialOffsets(addSpatialOffsets(base, ownOffsets), cameraOffsets);
}
