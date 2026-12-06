import { ecosystemSurfaces } from '../webgl/xmb/ecosystemOcean.js';
/**
 * EvolutionScene creative workspace — Phase 5 Delivery 3.
 * Edit this composition to enable reusable rendering engines.
 * Phase 6 will supply its custom sculpture, materials and choreography.
 */
import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'evolution',
  shareSimulation: true,
  surfaces: ecosystemSurfaces,
  particles: { enabled: false },
});
