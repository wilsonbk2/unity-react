/** Public chapter order is independent of the retained artwork buffer indices.
 * D1.1 changes routing only; unused targets/files remain until D1.2.
 */
export const SCENE_REGISTRY = Object.freeze([
  { id: 'home', hash: '', progress: 0, label: 'OPENING', title: 'Opening', particleTargetIndex: 0 },
  { id: 'chaos', hash: '#chaos', progress: 0.05, label: 'CHAOS', title: 'Chaos', particleTargetIndex: 0, scrollWeight: 1.55 },
  { id: 'foundation', hash: '#foundation', progress: 0.12, label: 'FOUNDATION', title: 'Foundation', particleTargetIndex: 1, scrollWeight: 1.70 },
  { id: 'etl', hash: '#etl', progress: 0.25, label: 'ETL', title: 'ETL', particleTargetIndex: 3, scrollWeight: 2.20 },
  { id: 'database', hash: '#database', progress: 0.39, label: 'DATABASE', title: 'Database', particleTargetIndex: 2, scrollWeight: 1.80 },
  { id: 'application', hash: '#application', progress: 0.52, label: 'APPLICATION', title: 'Application', particleTargetIndex: 4, scrollWeight: 1.60 },
  { id: 'ecosystem', hash: '#ecosystem', progress: 1, label: 'ECOSYSTEM', title: 'Ecosystem', particleTargetIndex: 7, scrollWeight: 2.00 },
].map(scene => Object.freeze(scene)));

export function getSceneAtProgress(progress) {
  const value = Number(progress) || 0;
  return SCENE_REGISTRY.reduce((best, scene) =>
    Math.abs(scene.progress - value) < Math.abs(best.progress - value) ? scene : best,
  SCENE_REGISTRY[0]);
}

export function getSceneFromHash(hash) {
  const id = String(hash || '').replace(/^#/, '').trim().toLowerCase();
  if (id === 'home' || id === 'opening' || !id) return SCENE_REGISTRY[0];
  // Old bookmarks reach the retained ecosystem chapter, never retired artwork.
  const canonical = ['evolution', 'automation', 'reporting', 'scale', 'results'].includes(id)
    ? 'ecosystem' : id;
  return SCENE_REGISTRY.find(scene => scene.id === canonical) || SCENE_REGISTRY[0];
}

// Keep the existing Evolution storage keys and art defaults without rewriting
// browser data. Both names refer to one setting identity during consolidation.
export const getSceneSettingsId = id => id === 'ecosystem' ? 'evolution' : id;
export const isSceneSettingsId = id => SCENE_REGISTRY.some(scene => scene.id === id) ||
  id === 'evolution';

export const STORY_SCENES = Object.freeze(SCENE_REGISTRY.map(({ id, progress }) => Object.freeze({ id, progress })));
export const STORY_ANCHORS = Object.freeze(SCENE_REGISTRY.map(({ id, hash, progress, label }) => Object.freeze({ id, hash, progress, label })));
export const STORY_CHAPTERS = Object.freeze(SCENE_REGISTRY.map(({ id, hash, title }) => Object.freeze({ id, hash, title, shortTitle: title })));
export const STORY_PROGRESS = Object.freeze(Object.fromEntries(SCENE_REGISTRY.map(({ id, progress }) => [id.toUpperCase(), progress])));

// Compatibility export: ordered presentation progress, not a target-array index.
export const PARTICLE_STAGE_PROGRESS = Object.freeze(SCENE_REGISTRY.filter(scene => scene.id !== 'chaos').map(scene => scene.progress));
