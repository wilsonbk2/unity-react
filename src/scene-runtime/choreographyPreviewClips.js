/** Delivery 4 / Phase 6 preview motion clips. No storage writes. */
import { SCENE_REGISTRY } from '../scenes/sceneRegistry.js';

const keyframe = (at, value, ease = 'inOutCubic') => ({ at, value, ease });
const makeTrack = (channel, property, pairs) => ({
  channel,
  property,
  keyframes: pairs.map(([at, value, ease]) => keyframe(at, value, ease)),
});

function defaultSceneClip(index) {
  const direction = index % 2 === 0 ? 1 : -1;
  const amplitude = 0.55 + (index % 4) * 0.08;
  return Object.freeze({
    durationMs: 7600 + (index % 3) * 600,
    tracks: [
      makeTrack('particles', 'rotationY', [[0, 0], [0.5, direction * 14 * amplitude], [1, 0]]),
      makeTrack('particles', 'rotationX', [[0, 0], [0.5, 4.5 * amplitude], [1, 0]]),
      makeTrack('wave', 'rotationY', [[0, 0], [0.5, direction * -8], [1, 0]]),
      makeTrack('camera', 'cameraDistance', [[0, 0], [0.5, 0.1], [1, 0]]),
      makeTrack('atmosphere', 'intensity', [[0, 0], [0.5, 0.08], [1, 0]]),
    ],
  });
}

const homeClip = Object.freeze({
  durationMs: 9800,
  tracks: [
    makeTrack('particles', 'positionY', [[0, -0.03], [0.28, 0.08, 'outCubic'], [0.65, 0.18], [1, -0.03]]),
    makeTrack('particles', 'positionZ', [[0, -0.10], [0.5, 0.22], [1, -0.10]]),
    makeTrack('particles', 'rotationY', [[0, -6], [0.45, 20], [1, -6]]),
    makeTrack('particles', 'rotationX', [[0, 2], [0.5, 8], [1, 2]]),
    makeTrack('particles', 'scaleX', [[0, 0.02], [0.4, 0.14], [1, 0.02]]),
    makeTrack('wave', 'positionY', [[0, -0.02], [0.45, 0.10], [1, -0.02]]),
    makeTrack('wave', 'positionZ', [[0, -0.12], [0.5, 0.16], [1, -0.12]]),
    makeTrack('wave', 'rotationX', [[0, -4], [0.5, -18], [1, -4]]),
    makeTrack('wave', 'rotationY', [[0, 6], [0.5, 18], [1, 6]]),
    makeTrack('wave', 'scaleX', [[0, 0], [0.5, 0.18], [1, 0]]),
    makeTrack('camera', 'cameraDistance', [[0, 0.04], [0.45, 0.22], [1, 0.04]]),
    makeTrack('atmosphere', 'intensity', [[0, 0.04], [0.45, 0.18], [1, 0.04]]),
  ],
});

const chaosClip = Object.freeze({
  durationMs: 8600,
  tracks: [
    makeTrack('particles', 'rotationY', [[0, 10], [0.35, 48, 'outCubic'], [0.7, -22], [1, 10]]),
    makeTrack('particles', 'rotationZ', [[0, 0], [0.35, 12], [0.7, -10], [1, 0]]),
    makeTrack('particles', 'positionZ', [[0, -0.08], [0.4, 0.28], [0.75, 0.12], [1, -0.08]]),
    makeTrack('particles', 'scaleX', [[0, 0.03], [0.32, 0.18], [0.7, 0.10], [1, 0.03]]),
    makeTrack('particles', 'scaleY', [[0, 0.03], [0.32, 0.18], [0.7, 0.10], [1, 0.03]]),
    makeTrack('wave', 'rotationZ', [[0, 4], [0.35, 24], [0.7, -18], [1, 4]]),
    makeTrack('wave', 'rotationY', [[0, -8], [0.35, -26], [0.7, 12], [1, -8]]),
    makeTrack('wave', 'positionX', [[0, -0.04], [0.35, 0.12], [0.7, -0.10], [1, -0.04]]),
    makeTrack('wave', 'positionZ', [[0, -0.05], [0.35, 0.18], [0.7, -0.02], [1, -0.05]]),
    makeTrack('camera', 'cameraDistance', [[0, 0.08], [0.35, 0.28], [0.7, 0.14], [1, 0.08]]),
    makeTrack('atmosphere', 'intensity', [[0, 0.06], [0.35, 0.22], [0.7, 0.15], [1, 0.06]]),
  ],
});

export const SCENE_CHOREOGRAPHY_PREVIEWS = Object.freeze(
  Object.fromEntries(SCENE_REGISTRY.map(({ id }, index) => {
    if (id === 'home') return [id, homeClip];
    if (id === 'chaos') return [id, chaosClip];
    return [id, defaultSceneClip(index)];
  }))
);

const testTrack = (channel, property, pairs) => ({
  channel, property,
  keyframes: pairs.map(([at, value, ease]) => ({ at, value, ease: ease || 'smooth' })),
});
export const delivery4PreviewClip = Object.freeze({
  durationMs: 6000,
  tracks: [
    testTrack('particles', 'rotationY', [[0, 0], [0.5, 34, 'inOutCubic'], [1, 0, 'inOutCubic']]),
    testTrack('particles', 'rotationX', [[0, 0], [0.5, 10], [1, 0]]),
    testTrack('particles', 'translationZ', [[0, 0], [0.5, 0.3], [1, 0]]),
    testTrack('wave', 'rotationY', [[0, 0], [0.5, -12], [1, 0]]),
    testTrack('wave', 'translationZ', [[0, 0], [0.5, -0.12], [1, 0]]),
    testTrack('camera', 'translationZ', [[0, 0], [0.5, -0.2], [1, 0]]),
    testTrack('atmosphere', 'intensity', [[0, 0], [0.5, 0.25], [1, 0]]),
  ],
});
