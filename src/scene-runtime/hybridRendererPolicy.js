/**
 * Phase 6 Delivery 1 — visual-quality-first renderer routing.
 * Foundation is intentionally pinned to the authentic legacy XMB + dust layers.
 * All other scene anchors use the shared 3D composition renderer.
 * Experimental shared depth and choreography remain opt-in independently.
 */
import { SCENE_REGISTRY } from '../scenes/sceneRegistry.js';

export const HYBRID_FADE_MS = 520;
export const HYBRID_MODES = Object.freeze({ LEGACY: 'legacy', SHARED: 'shared' });

export function hybridSceneAtProgress(progress) {
  const value = Number.isFinite(progress) ? progress : 0;
  return SCENE_REGISTRY.reduce((best, scene) =>
    Math.abs(scene.progress - value) < Math.abs(best.progress - value) ? scene : best,
  SCENE_REGISTRY[0]);
}

export function hybridRendererForProgress(progress) {
  return hybridSceneAtProgress(progress).id === 'foundation'
    ? HYBRID_MODES.LEGACY : HYBRID_MODES.SHARED;
}
