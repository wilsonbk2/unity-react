/** Approved Opening composition, consumed by both existing renderer paths. */
import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'home',
  surfaces: [
    { id: 'upper-veil', geometry: 'opening-veil', options: { heroSide: 1, opacityScale: 0.99 }, sparkleTimeOffset: 0 },
    { id: 'lower-veil', geometry: 'opening-veil', options: { heroSide: -1, opacityScale: 0.98 }, sparkleTimeOffset: 0.31 },
  ],
  streams: [{ id: 'awakening-current', formation: 'awakening',
    groups: ['channel', 'surface-skimming', 'upper-lower-spray', 'rejoining-currents'] }],
  effects: [{ id: 'apex-light', renderer: 'css' }],
});
