import { observeChapterFrame } from '../presentation/chapterPresentation.js';
import { STORY_PROGRESS } from '../scenes/sceneRegistry.js';

/** Optical effects read the time of the frame actually drawn by the engine. */
export function publishParticleFrame(state, progress, frameRef) {
  observeChapterFrame(state,progress);
  if (state.motionFrame) {
    const motion = state.motionFrame;
    const weight = motion.weights[1];
    const visibility = weight * weight * (3 - 2 * weight);
    if (frameRef) {
      Object.assign(frameRef.current, { time: state.time, chaosReady: visibility > 0.001,
        chaosVisibility: visibility, spatial: state.renderedSpatial, motion, weights: motion.weights });
    }
    return visibility > 0.001;
  }
  const entering = state.openingTransitionActive &&
    (state.openingTransitionType === 'entry-to-chaos' || state.openingTransitionType === 'foundation-to-chaos') &&
    state.currentOpeningProgress >= 0.96;
  const settled = !state.openingTransitionActive && !state.stageTransitionActive &&
    state.openingState === 'chaos' && state.currentStageIndex === 0;
  const ready = progress === STORY_PROGRESS.CHAOS && (entering || settled);
  if (frameRef) {
    frameRef.current.time = state.time;
    frameRef.current.chaosReady = ready;
  }
  return ready;
}
