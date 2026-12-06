import { THEMES, themeById, contrastInk } from './themes.js';
export { THEMES };
export const PREFERENCE_KEY='unity-presentation-v1';
export const QUALITY_CHOICES=['auto','ultra','performance'];
export function classifyDevice(navigatorLike=globalThis.navigator) {
  const n=navigatorLike||{}, memory=Number(n.deviceMemory),cores=Number(n.hardwareConcurrency);
  if(n.connection?.saveData)return {level:'performance',reason:'Data-saving preference'};
  if((memory>0&&memory<=4)||(cores>0&&cores<=4))return {level:'performance',reason:'Limited device hints (estimate)'};
  if(memory>=8&&cores>=8)return {level:'ultra',reason:'Higher-capacity device hints (estimate)'};
  return {level:'performance',reason:'Conservative fallback: device hints are incomplete'};
}
const automatic=classifyDevice();
let saved={};try{saved=JSON.parse(globalThis.localStorage?.getItem(PREFERENCE_KEY)||'{}')||{};}catch{ /* private/blocked storage uses session state */ }
let state=Object.freeze({themeId:themeById(saved.themeId).id,quality:QUALITY_CHOICES.includes(saved.quality)?saved.quality:'auto',
  resolvedQuality:automatic.level,autoReason:automatic.reason});
state=Object.freeze({...state,resolvedQuality:state.quality==='auto'?automatic.level:state.quality});
const listeners=new Set();
export const getPresentation=()=>state;
export const subscribePresentation=listener=>{listeners.add(listener);return()=>listeners.delete(listener);};
export const getTheme=()=>themeById(state.themeId);
function applyTokens() {
  if(!globalThis.document)return;
  const t=getTheme(),root=document.documentElement;
  const tokens={accent:t.primary,secondary:t.secondary,highlight:t.highlight,glow:t.glow,'accent-ink':contrastInk(t.primary),
    'logo-primary':t.logoPrimary,'logo-secondary':t.logoSecondary,bg:t.neutrals.bg,track:t.neutrals.track,surface:t.neutrals.surface,
    text:t.neutrals.text,muted:t.neutrals.muted,border:`${t.primary}40`,edge:`${t.primary}80`,shadow:'#00000050'};
  for(const [key,value]of Object.entries(tokens))root.style.setProperty('--theme-'+key,value);
  root.dataset.unityTheme=t.id;root.dataset.unityQuality=state.resolvedQuality;
}
function update(next,persist=true) {
  const themeId=next.themeId===undefined?state.themeId:themeById(next.themeId).id;
  const quality=QUALITY_CHOICES.includes(next.quality)?next.quality:state.quality;
  if(themeId===state.themeId&&quality===state.quality)return;
  state=Object.freeze({...state,themeId,quality,resolvedQuality:quality==='auto'?automatic.level:quality});
  if(persist)try{localStorage.setItem(PREFERENCE_KEY,JSON.stringify({themeId,quality}));}catch{ /* usable without storage */ }
  applyTokens();listeners.forEach(listener=>listener());
}
export const setTheme=id=>update({themeId:id});
export const setQuality=quality=>update({quality});
export function renderPixelRatio(scene,deviceRatio=globalThis.devicePixelRatio||1) {
  // Foundation's reference resolution, counts and material are protected.
  return Math.min(deviceRatio,scene==='foundation'?2:state.resolvedQuality==='ultra'?2:1);
}
export const qualityNotice=()=>`${state.quality==='auto'?'Auto → ':''}${state.resolvedQuality==='ultra'?'Ultra':'Performance'}. ${state.quality==='auto'?state.autoReason+'. ':''}Eligible canvases use up to ${state.resolvedQuality==='ultra'?'2×':'1×'} device pixel ratio. Increasing quality may reduce performance. Foundation retains its reference quality.`;
applyTokens();
if(globalThis.window)window.addEventListener('storage',event=>{
  if(event.key!==PREFERENCE_KEY&&event.key!==null)return;
  let value;try{value=JSON.parse(event.newValue||'{}')||{};}catch{return;}
  update({themeId:value.themeId||'violet',quality:QUALITY_CHOICES.includes(value.quality)?value.quality:'auto'},false);
});
