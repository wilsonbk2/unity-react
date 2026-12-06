// Author-only operations. Existing setting stores remain authoritative; every
// operation is explicitly Foundation-scoped and never clears localStorage.
import publishedDefaults from '../scenes/backgroundDefaults.json';
import { getSceneSpatialTransform, resetSceneSpatialTransform } from '../webgl/spatial/sceneSpatialSettings.js';
import { getSceneParticleAppearance, overrideSceneParticleAppearance, resetSceneParticleAppearance } from '../webgl/particles/particleAppearance.js';
import { getSceneWaveAppearance, overrideSceneWaveAppearance, resetSceneWaveAppearance } from '../webgl/xmb/waveAppearance.js';
import { DEFAULT_LIVING_MOTION, updateXMBLivingMotion, resetXMBLivingMotion } from '../webgl/xmb/waveLivingSettings.js';
import { resetSceneWaveMorph } from '../webgl/xmb/waveMorphSettings.js';
import { DEFAULT_STREAM_MOTION, updateStreamMotion, resetStreamMotion } from '../webgl/particles/particleStreamMotion.js';
import { resetSceneGradient } from '../scenes/scenePresets.js';
import { resetXMBScene } from '../webgl/background/xmbGradientPresets.js';

export function foundationSpatialDefaults(target) {
  return getSceneSpatialTransform('foundation', target,
    publishedDefaults.settings?.['unity-scene-spatial-v1'] ?? { scenes: {} });
}

export function resetEntireFoundation() {
  resetSceneSpatialTransform('foundation', 'wave');
  resetSceneSpatialTransform('foundation', 'particles');
  resetSceneParticleAppearance('foundation');
  resetSceneWaveAppearance('foundation');
  resetXMBLivingMotion('foundation');
  resetSceneWaveMorph('foundation');
  resetStreamMotion('main'); resetStreamMotion('secondary');
  resetSceneGradient('foundation'); resetXMBScene('foundation');
}

// Remaining common individual controls use the same published/default getters.
// No new storage format or cross-scene editing adapter is introduced.
export const FOUNDATION_RESET_GROUPS = {
  particles: { label: 'Particle appearance', defaults: () => getSceneParticleAppearance('foundation', publishedDefaults.settings?.['unity-particle-appearance-v1'] ?? { scenes: {} }), update: patch => overrideSceneParticleAppearance('foundation', patch) },
  wave: { label: 'XMB appearance', defaults: () => getSceneWaveAppearance('foundation', publishedDefaults.settings?.['unity-xmb-wave-appearance-v1'] ?? { scenes: {} }), update: patch => overrideSceneWaveAppearance('foundation', patch) },
  living: { label: 'XMB living motion', defaults: () => DEFAULT_LIVING_MOTION, update: patch => updateXMBLivingMotion('foundation', patch) },
  main: { label: 'Main particle stream', defaults: () => DEFAULT_STREAM_MOTION, update: patch => updateStreamMotion('main', patch) },
  secondary: { label: 'Secondary particle stream', defaults: () => DEFAULT_STREAM_MOTION, update: patch => updateStreamMotion('secondary', patch) },
};
export function resetFoundationSetting(group, key) {
  const item = FOUNDATION_RESET_GROUPS[group];
  if (!item) return false;
  const defaults = item.defaults();
  if (!Object.prototype.hasOwnProperty.call(defaults, key)) return false;
  item.update({ [key]: defaults[key] });
  return true;
}
