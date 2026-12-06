/** D6.1 static silhouettes. Stable native target slots; later choreography stays separate. */
const TAU=Math.PI*2;
export const studyHash=(i,s=0)=>{let n=Math.imul(i+1,374761393)^Math.imul(s+11,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
export const VEIL_STRANDS=540;
export function veilPoint(strand,t){
 const layer=strand%3,u=Math.floor(strand/3)/179;
 const center=[-1.15,.82,.05][layer],width=[.82,1.10,1.45][layer];
 const top=[1.45,1.32,.91][layer]+.10*Math.sin(u*4.7+layer);
 const length=[1.8,1.96,1.35][layer]+.30*Math.sin(u*5.5+layer*.8)+.11*(studyHash(strand,9)-.5);
 const fold=Math.sin(u*TAU*1.6+layer*.7);
 const x=center+(u-.5)*width+.16*Math.sin(t*Math.PI*.85+u*3.4)*t+(layer===0?-.24:.14)*t*t;
 const y=top-length*t+.07*Math.sin(t*Math.PI)*fold;
 const z=[.26,.02,-.65][layer]+.20*fold+.13*Math.sin(t*Math.PI*1.3+u*3.5);
 return [x,y,z];
}
export function samplePresentationStudy(mode,i,u,v,w){
 if(mode===2){const strand=i%VEIL_STRANDS,t=i%100<3?1:u;const p=veilPoint(strand,t);p[0]+=(v-.5)*.003;p[2]+=(w-.5)*.004;return p;}
 throw new Error('Retired particle-wave study '+mode);
}
export function presentationFibers(mode){
 const positions=[],styles=[];
 if(mode!==2)throw new Error('Retired particle-wave filaments '+mode);
 const lines=VEIL_STRANDS;
 for(let line=0;line<lines;line++)for(let j=0;j<96;j++)for(let end=0;end<2;end++){
  const t=(j+end)/96;let p;
  p=veilPoint(line,t);
  positions.push(...p);styles.push(mode===2?.11:.13,mode===2?line%3/3:line/lines,0);
 }
 return {positions:new Float32Array(positions),styles:new Float32Array(styles),count:positions.length/3};
}
