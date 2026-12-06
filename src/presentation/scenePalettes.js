import { getTheme,subscribePresentation } from './preferences.js';
import { rgb,hex } from './themes.js';
const keys=['primary','secondary','highlight','haze','deep','cloudA','cloudB'];
const records=new Map();
const now=()=>globalThis.performance?.now()||0;
function target(id) {return getTheme().scenes[id];}
export function sampleScenePalette(id,time=now()) {
  // Enforced at the shared boundary, not merely through a UI convention.
  if(id==='foundation')return null;
  const profile=target(id);if(!profile)return null;
  let r=records.get(id);
  if(!r){r={from:{},colors:{},hex:{},css:{},started:-Infinity,settled:false,sampled:-Infinity};for(const k of keys)r.colors[k]=new Float32Array(rgb(profile[k]));records.set(id,r);}
  if(r.settled||time-r.sampled<8)return r;
  r.sampled=time;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
  const p=reduced?1:Math.max(0,Math.min(1,(time-r.started)/800));const ease=p*p*(3-2*p);
  for(const k of keys){
    if(r.from[k])for(let j=0;j<3;j++)r.colors[k][j]=r.from[k][j]+(r.to[k][j]-r.from[k][j])*ease;
    r.hex[k]=hex(r.colors[k]);r.css[k]=Array.from(r.colors[k],v=>Math.round(v*255)).join(',');
  }
  r.settled=p>=1;
  return r;
}
let previous=getTheme().id;
subscribePresentation(()=>{
  if(previous===getTheme().id)return;
  const time=now();
  for(const [id,r]of records){sampleScenePalette(id,time);r.from={};r.to={};for(const k of keys){r.from[k]=r.colors[k].slice();r.to[k]=rgb(target(id)[k]);}r.started=time;r.settled=false;r.sampled=-Infinity;}
  previous=getTheme().id;
});
// Draw-only adapter. It never writes motion state, correspondence, or presets.
const particleColors=new Float32Array(6);
export function particleThemeColors(color,accent,homeWeight,chaosWeight,foundationWeight=0,etlWeight=0,databaseWeight=0,applicationWeight=0,ecosystemWeight=0) {
  const w=Math.max(0,Math.min(1,homeWeight+chaosWeight+etlWeight+databaseWeight+applicationWeight+ecosystemWeight));if(w+foundationWeight<.000001)return null;
  const home=sampleScenePalette('home').colors,chaos=sampleScenePalette('chaos').colors;
  const etl=etlWeight>0?sampleScenePalette('etl').colors:null;
  const database=databaseWeight>0?sampleScenePalette('database').colors:null;
  const application=applicationWeight>0?sampleScenePalette('application').colors:null,ecosystem=ecosystemWeight>0?sampleScenePalette('ecosystem').colors:null;
  for(let j=0;j<3;j++){
    particleColors[j]=(1-w)*color[j]+homeWeight*home.primary[j]+chaosWeight*chaos.primary[j]+etlWeight*(etl?.primary[j]||0)+databaseWeight*(database?.primary[j]||0)+applicationWeight*(application?.primary[j]||0)+ecosystemWeight*(ecosystem?.primary[j]||0);
    particleColors[j+3]=(1-w)*accent[j]+homeWeight*home.secondary[j]+chaosWeight*chaos.secondary[j]+etlWeight*(etl?.secondary[j]||0)+databaseWeight*(database?.secondary[j]||0)+applicationWeight*(application?.secondary[j]||0)+ecosystemWeight*(ecosystem?.secondary[j]||0);
    // Narrow D5.1 exception: ONLY 16% of the secondary contribution, never primary/XMB.
    particleColors[j+3]+=(home.secondary[j]-accent[j])*.16*foundationWeight;
  }
  return particleColors;
}

// Draw-only atmospheric color profiles; authored gradients stay stored unchanged.
// The existing gradient transition handles live switching; no added draw pass.
export function foundationAmbientGradient(gradient,id) {
  // ETL is sculpture-led: retain neutral space instead of its legacy blue wash.
  if(id==='etl'||id==='database'||id==='application'||id==='ecosystem'||id==='evolution'){
    const tint=rgb(getTheme().scenes[id==='evolution'?'ecosystem':id].deep);
    return {...gradient,top:'#08080E',bottom:hex([.036,.035,.052].map((v,j)=>v+(tint[j]-v)*.035)),intensity:1};
  }
  if(id!=='foundation')return gradient;
  const accent=rgb(getTheme().primary),graphite=rgb('#131219');
  // Keep the upper space neutral; concentrate theme illumination at the foot.
  return {...gradient,top:'#09090D',bottom:hex(graphite.map((v,j)=>v+(accent[j]-v)*.20))};
}
