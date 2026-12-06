import { openingWavePose } from '../../scenes/openingArt.js';
import { getSceneSpatialTransform } from '../spatial/sceneSpatialSettings.js';
import { getSceneWaveAppearance } from './waveAppearance.js';
const ease = n => { const t=Math.max(0,Math.min(1,n)); return t*t*(3-2*t); };
export function journeyWaveWeights(progress=0.05) {
  const home=1-ease(progress/0.05), foundation=ease((progress-0.05)/0.07);
  return { home, chaos: 1-home-foundation, foundation };
}
export function journeyWaveState(progress, compact) {
  const weights=journeyWaveWeights(progress);
  const poses=[openingWavePose(compact),getSceneSpatialTransform('chaos','wave'),getSceneSpatialTransform('foundation','wave')];
  const amounts=[weights.home,weights.chaos,weights.foundation];
  const transform=Object.fromEntries(Object.keys(poses[0]).map(key=>[key,poses.reduce((v,p,i)=>v+p[key]*amounts[i],0)]));
  const appearances=['home','chaos','foundation'].map(id=>getSceneWaveAppearance(id));
  const appearance=Object.fromEntries(['brightness','opacity','highlights','glow'].map(key=>[key,appearances.reduce((v,a,i)=>v+a[key]*amounts[i],0)]));
  const rgb=appearances.map(a=>[1,3,5].map(i=>parseInt(a.color.slice(i,i+2),16)));
  appearance.color='#'+[0,1,2].map(c=>Math.round(rgb.reduce((v,a,i)=>v+a[c]*amounts[i],0)).toString(16).padStart(2,'0')).join('');
  return {weights,transform,appearance};
}
