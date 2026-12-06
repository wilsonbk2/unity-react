import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { getSceneWaveAppearance } from './waveAppearance.js';
import { subscribeSceneSpatialSettings } from '../spatial/sceneSpatialSettings.js';
import { subscribeWaveAppearance } from './waveAppearance.js';
import { SCULPTURES } from '../../scenes/sculptureCatalog.js';
import { journeyWaveState } from './journeyWave.js';
import { createXMBWave } from './index.js';

/** Multiple independently authored surfaces, all using the existing XMB engine.
 * No context, clock or persistent settings are created here.
 */
export function createXMBSurfaceGroup(gl, canvas, composition) {
  const entries = [];
  try {
    for (const spec of composition.surfaces) {
      const authoredVeil = spec.geometry === 'opening-veil';
      // The three Chaos sheets share one spline simulation, texture and mesh.
      // Only geometry phase/material uniforms change between their draw calls.
      const wave = (composition.id === 'chaos'||composition.shareSimulation) && entries.length ? entries[0].wave : createXMBWave(gl, canvas, {
        sceneId: composition.id,
        defaultMorphShape: authoredVeil ? 'classic' : spec.geometry,
      });
      entries.push({ spec, wave, options: {
        ...spec.options, heroVeil: authoredVeil ? 1 : 0,
      } });
      // Initial geometry is resolved by the engine; never overwrite a saved editor choice.
    }
  } catch (error) {
    [...new Set(entries.map(({ wave }) => wave))].forEach(wave => wave.destroy());
    throw error;
  }
  let cachedJourney = null, cachedProgress, cachedCompact;
  const invalidate = () => { cachedJourney = null; };
  let homeAppearance = composition.id === 'home' ? getSceneWaveAppearance('home') : null;
  const unsubscribe = composition.id === 'chaos'
    ? [subscribeSceneSpatialSettings(invalidate), subscribeWaveAppearance(invalidate)]
    : composition.id === 'home' ? [subscribeWaveAppearance(() => { homeAppearance=getSceneWaveAppearance('home'); })] : [];
  return {
    entries,
    render(time, baseTransform, sparkles = null, sparkleTime = time, context = {}) {
      const progress = context.progress ?? 0.05;
      const compact = canvas.width / Math.max(1, canvas.height) < 0.86;
      if (composition.id === 'chaos' && (!cachedJourney || cachedProgress !== progress || cachedCompact !== compact)) {
        cachedJourney = journeyWaveState(progress, compact);
        cachedProgress = progress; cachedCompact = compact;
      }
      const journey = cachedJourney;
      for (const { spec, wave, options } of entries) {
        if (journey) {
          const { weights, transform, appearance } = journey;
          const layer = options.shockLayer;
          const visibility = layer === 0 ? 1 : layer === 1 ? weights.home + weights.chaos*0.8 : weights.chaos*0.65;
          if (visibility < 0.0001) continue;
          wave.setTransform(transform);
          wave.render(time, { ...options, colorOnly: layer > 0, appearance, layerVisibility: visibility,
            heroSide: layer === 0 ? 1 : -1, heroVeil: weights.home,
            journeyChaos: weights.chaos / Math.max(0.000001, 1-weights.home), reducedMotion: context.reducedMotion });
          continue;
        }
        wave.setTransform({ ...baseTransform, ...spec.transform });
        const palette = ['home','application','ecosystem'].includes(composition.id) ? sampleScenePalette(composition.id) : null;
        if(palette && homeAppearance)homeAppearance.color=palette.hex.primary;
        wave.render(time + (spec.timeOffset || 0), { ...options, reducedMotion: context.reducedMotion,
          ...(palette ? { appearance:composition.id==='ecosystem'?{color:palette.hex.primary,brightness:1.8,opacity:context.visibility??1,highlights:.5,glow:.12}:composition.id==='application'?{color:palette.hex.primary,brightness:.8,opacity:context.visibility??.13,highlights:.3,glow:.12}:homeAppearance,
            heroTintColor:palette.colors.primary,heroHighlight:palette.colors.highlight } : {}) });
      }
      if (sparkles && composition.id !== 'chaos' && !SCULPTURES[composition.id]) for (const { spec, wave, options } of entries) {
        sparkles.render(sparkleTime + (spec.sparkleTimeOffset || 0), wave.getTransform(), options);
      }
    },
    destroy() { unsubscribe.forEach(fn => fn()); [...new Set(entries.map(({ wave }) => wave))].forEach(wave => wave.destroy()); },
  };
}
