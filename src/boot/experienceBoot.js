import { getSceneFromHash } from '../scenes/sceneRegistry.js';
import { getPresentation, subscribePresentation } from '../presentation/preferences.js';

// One session gate, advanced by the existing native render loop. No extra RAF,
// WebGL context, loading delay or simulated byte counter.
const tasks = new Map([['preferences',false],['logo',false],['fonts',false],['particles',false],['xmb',false]]);
// The URL hash is already the journey's persistence mechanism. Resolve it
// before React mounts; do not add a second last-chapter storage key.
const initialChapter=getSceneFromHash(location.hash);
export const getBootChapter=()=>initialChapter;
export const isChapterRestoration=()=>initialChapter.id!=='home';
let xmbPrepared=false, chaosPrepared=initialChapter.id!=='chaos';
export function bootChaosReady(){chaosPrepared=true;if(xmbPrepared)bootTask('xmb');}
const listeners=new Set();
let phase='loading', failure='', last=null, clock=0, reveal=0, allowFallback=false;
let initialized=false, savedScrollRestoration;
const stopWatchdog=()=>clearTimeout(window.__unityBootDeadline);
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const reduced=()=>motionPreference.matches;
export const getBootPhase=()=>phase;
export const subscribeBoot=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
export const bootReveal=()=>phase==='entered'?1:reveal;
export const bootGraphicsFallback=()=>document.documentElement.dataset.unityGraphics==='fallback';
function sync(){
  const html=document.documentElement, root=document.getElementById('root');
  html.dataset.unityBoot=phase;
  root?.toggleAttribute('inert',phase!=='entered');
  const complete=[...tasks.values()].filter(Boolean).length;
  const status=document.getElementById('boot-status');
  const labels={preferences:'Restoring presentation',logo:'Decoding Unity artwork',fonts:'Preparing typography',particles:'Preparing native particles',xmb:'Preparing scene surfaces'};
  if(status)status.textContent=phase==='error'?failure:phase==='ready'?'Your experience is ready':phase==='restoring'?`Restoring ${initialChapter.title}`:phase==='entering'?'Entering Unity':`${labels[[...tasks].find(([,done])=>!done)?.[0]]||'Preparing Unity'} · ${complete} of ${tasks.size} checks`;
  const bar=document.getElementById('boot-progress');
  if(bar){bar.style.setProperty('--boot-complete',String(complete/tasks.size));bar.setAttribute('aria-valuenow',String(complete));}
  const entryOptions=document.getElementById('boot-entry-options');
  if(entryOptions){
    entryOptions.hidden=phase!=='ready';
    for(const control of entryOptions.querySelectorAll('button,input'))control.disabled=phase!=='ready';
  }
  const loading=document.getElementById('boot-loading');if(loading)loading.hidden=!['loading','error'].includes(phase);
  const retry=document.getElementById('boot-retry');if(retry)retry.hidden=phase!=='error';
  const fallback=document.getElementById('boot-fallback');if(fallback)fallback.hidden=phase!=='error'||!allowFallback||!tasks.get('logo');
  if(['ready','error','entered'].includes(phase))stopWatchdog();
  if(phase==='entered'){
    document.getElementById('unity-boot')?.setAttribute('hidden','');
    if(savedScrollRestoration)history.scrollRestoration=savedScrollRestoration;
  }
  listeners.forEach(fn=>fn());
}
export function bootTask(name){
  if(name==='xmb'){xmbPrepared=true;if(!chaosPrepared)return;}
  if(tasks.has(name)&&!tasks.get(name)){tasks.set(name,true);if(phase==='loading'&&[...tasks.values()].every(Boolean)){phase=isChapterRestoration()?'restoring':'ready';stopWatchdog();}sync();}
}
export function bootFailure(message,canFallback=false){if(phase==='entered')return;failure=message;allowFallback=canFallback;phase='error';sync();}
function finish(){
  phase='entered';reveal=1;sync();
  document.querySelector('.navigation-chapter[aria-current="page"]')?.focus({preventScroll:true});
}
export function advanceBoot(timestamp){
  const delta=last===null?0:Math.min(.05,Math.max(0,(timestamp-last)/1000));last=timestamp;
  if(!document.hidden&&!reduced())clock+=delta;
  if(phase==='restoring'){
    // Dismiss immediately on readiness. This is a short crossfade, never a
    // minimum loading time and never an Opening/chapter-navigation animation.
    reveal=Math.min(1,reveal+delta/(reduced()?.25:.65));
    const mix=reveal*reveal*(3-2*reveal);
    document.documentElement.style.setProperty('--boot-logo-opacity',String(1-mix));
    document.documentElement.style.setProperty('--boot-ui-opacity',String(1-mix));
    document.documentElement.style.setProperty('--boot-restored-opacity',String(mix));
    if(reveal>=1)finish();
  }
  if(phase==='entering'){
    // Cinematic duration, never a resource-readiness timeout.
    reveal=Math.min(1,reveal+delta/(reduced()?.65:3.8));
    const ease=(a,b)=>{const x=Math.max(0,Math.min(1,(reveal-a)/(b-a)));return x*x*(3-2*x);};
    document.documentElement.style.setProperty('--boot-logo-opacity',String(1-ease(.12,.55)));
    document.documentElement.style.setProperty('--boot-ui-opacity',String(1-ease(0,.2)));
    document.documentElement.style.setProperty('--boot-background-opacity',String(ease(.3,1)));
    document.documentElement.style.setProperty('--boot-apex-opacity',String(ease(.7,1)));
    if(reveal>=.46&&!document.documentElement.hasAttribute('data-boot-brand')){
      document.documentElement.setAttribute('data-boot-brand','');listeners.forEach(fn=>fn());
    }
    if(reveal>=1)finish();
  }
  return {active:phase==='entered'?0:isChapterRestoration()?2:1,unfold:reveal,time:clock,reduced:reduced()?1:0};
}
export function initializeBoot(){
  if(initialized)return;initialized=true;window.__unityBootFail=bootFailure;
  savedScrollRestoration=history.scrollRestoration;history.scrollRestoration='manual';window.scrollTo(0,0);
  document.getElementById('boot-enter')?.addEventListener('click',()=>{
    if(phase!=='ready')return;
    // Dispatch synchronously while the entrance click can still unlock playback.
    if(document.getElementById('boot-music')?.checked)document.dispatchEvent(new Event('unity:entry-music'));
    phase='entering';reveal=0;sync();
  });
  document.getElementById('boot-retry')?.addEventListener('click',()=>location.reload());
  document.getElementById('boot-fallback')?.addEventListener('click',()=>{document.documentElement.dataset.unityGraphics='fallback';finish();});
  const quality=()=>{const p=getPresentation();const node=document.getElementById('boot-quality');if(node)node.textContent=`Graphics: ${p.quality==='auto'?'Auto → ':''}${p.resolvedQuality==='ultra'?'Ultra':'Performance'}. You can increase quality in the controls; performance may vary.`;};
  quality();subscribePresentation(quality);bootTask('preferences');
  const logo=document.getElementById('boot-logo');
  if(logo)logo.decode().then(()=>{const brand=logo.parentElement;brand.style.setProperty('--boot-logo-url',`url("${logo.currentSrc||logo.src}")`);brand.style.setProperty('--boot-tinted','1');logo.style.opacity='0';bootTask('logo');}).catch(()=>bootFailure('Unity artwork could not load. Please retry.'));
  else bootFailure('Unity artwork is missing. Please retry.');
  Promise.resolve(document.fonts?.ready).then(()=>bootTask('fonts')).catch(()=>bootFailure('Typography could not initialize. Please retry.'));
  sync();
}
