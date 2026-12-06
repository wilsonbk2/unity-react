/**
 * Runtime lookup of authored scene definitions.
 * Each named scene export lives in its own *Scene.jsx creative workspace.
 * Existing scene default exports remain intact and aren't mounted here.
 */
import { SCENE_REGISTRY } from '../scenes/sceneRegistry';
import { getSceneAtProgress } from '../scenes/scenePresets';
import { sceneComposition as opening } from '../scenes/OpeningScene';
import { sceneComposition as chaos } from '../scenes/ChaosScene';
import { sceneComposition as foundation } from '../scenes/FoundationScene';
import { sceneComposition as database } from '../scenes/DatabaseScene';
import { sceneComposition as etl } from '../scenes/ETLScene';
import { sceneComposition as application } from '../scenes/ApplicationScene';
import { sceneComposition as evolution } from '../scenes/EvolutionScene';

// Evolution's current artwork is retained under the approved Ecosystem identity.
const ecosystem = Object.freeze({ ...evolution, id: 'ecosystem' });
const definitions = [opening, chaos, foundation, etl, database, application, ecosystem];

const ids = SCENE_REGISTRY.map(({ id }) => id);
if (definitions.length !== ids.length ||
    definitions.some((definition, i) => definition.id !== ids[i])) {
  throw new Error('SceneComposer: scene definitions do not match sceneRegistry order');
}

export const SCENE_COMPOSITIONS = Object.freeze(
  Object.fromEntries(definitions.map((definition) => [definition.id, definition]))
);

export function getSceneComposition(sceneId) {
  return SCENE_COMPOSITIONS[sceneId] || SCENE_COMPOSITIONS.home;
}

export function getSceneCompositionAtProgress(progress) {
  return getSceneComposition(getSceneAtProgress(progress).id);
}
