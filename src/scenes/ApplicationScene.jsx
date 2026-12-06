import { SCULPTURES } from './sculptureCatalog.js';
/**
 * ApplicationScene creative workspace — Phase 5 Delivery 3.
 * Edit this composition to enable reusable rendering engines.
 * Phase 6 will supply its custom sculpture, materials and choreography.
 */
import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'application',
  surfaces: [{ id: 'application-spline', geometry: SCULPTURES.application.shape, options: { opacityScale: 1 } }], // Set true to preview a classic XMB surface (shared mode)
  particles: { enabled: true },
});
