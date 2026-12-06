import { getBootChapter, getBootPhase } from '../boot/experienceBoot.js';
import { getSceneAtProgress, SCENE_REGISTRY } from '../scenes/sceneRegistry.js';
// Read-only presentation lifecycle. It observes the existing native frame;
// it never advances scene progress, particles, cameras or animation clocks.
let requested=getBootChapter().id;
let state=Object.freeze({chapter:requested,ready:false,visit:0});
const listeners=new Set(),settledListeners=new Set();
// Physical anchor synchronization happens before newly settled UI is revealed.
export const beforeChapterReveal=fn=>{settledListeners.add(fn);return()=>settledListeners.delete(fn);};
export const getChapterPresentation=()=>state;
export const subscribeChapterPresentation=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
function publish(next){
  state=Object.freeze(next);
  document.documentElement.dataset.editorialPhase=next.ready?'ready':'transitioning';
  listeners.forEach(fn=>fn());
}
export function beginChapterPresentation(id){
  if(id===requested&&state.ready)return;
  requested=id;
  publish({chapter:id,ready:false,visit:state.visit+1});
}
export function observeChapterFrame(particleState,progress){
  if(getBootPhase()!=='entered')return;
  const chapter=getSceneAtProgress(progress).id;
  if(chapter!==requested)return;
  const motion=particleState.motionFrame;
  const index=SCENE_REGISTRY.findIndex(scene=>scene.id===chapter);
  const ready=motion?!motion.active&&motion.weights[index]>.999:
    !particleState.openingTransitionActive&&!particleState.stageTransitionActive;
  if(ready&&!state.ready){
    settledListeners.forEach(fn=>fn(chapter));
    publish({...state,chapter,ready:true});
  }
}
