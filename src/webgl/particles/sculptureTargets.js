import { createETLWeaveTarget } from './etlWeave.js';
import { createDatabaseTarget } from './databaseNetwork.js';
/** Phase 6 scene studies. Deterministic XYZ sculpture meshes in the existing
 * particle buffers; no additional renderer, emitter or animation loop. */
import { samplePresentationStudy,studyHash as hash } from './presentationStudies.js';
// Keep retained generator IDs stable; retired IDs deliberately have no sampler.
const generators={2:(...args)=>samplePresentationStudy(2,...args)};
export function createSculptureTarget(sceneIndex,count){
 if(sceneIndex===1)return createETLWeaveTarget(count);
 if(sceneIndex===0)return createDatabaseTarget(count);
 const sample=generators[sceneIndex];if(!sample)throw new Error('Unknown sculpture '+sceneIndex);
 const out=new Float32Array(count*3);
 for(let i=0;i<count;i++){const p=sample(i,hash(i,1),hash(i,2),hash(i,3));out.set(p,i*3);}
 return out;
}
