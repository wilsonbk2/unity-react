// Read-only editorial clearance, derived from the ORIGINAL classic XMB shader
// and spline-reverse.js limits. This does not sample, move or replace the art.
import { foundationRotationMatrix } from '../webgl/spatial/foundationSpatial.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smoother = x => { const t = clamp(x, 0, 1); return t*t*t*(t*(t*6-15)+10); };
export function classicWaveEnvelope(settings, pose, rect) {
  const a = key => Math.abs(Number(settings[key]) || 0);
  // tanh tables are [-1,1], kernel convex mixes [-1,1], differences [-2,2],
  // temporal smoothing and cubic B-spline bases are convex. Thus |texture|<=d.
  const d = a('rePipelineBlend') * (2*a('reKernelGain') + a('bandAmplitude') + a('bandSecondaryAmp'))
    + Math.abs(1-settings.rePipelineBlend) * (a('travelAmp1')*a('tension') + a('travelAmp2') + a('perturbation')*a('perturbationScale'));
  const center = settings.waveBias * (1-settings.damping);
  const spread = a('waveCosAmp')*Math.abs(1-settings.damping) + a('tension') + a('perturbation')*a('perturbationScale')*.75;
  const soft = a('waveSoftClip');
  const wave = v => soft * Math.tanh(v * settings.waveHeightScale / Math.max(soft,.0001));
  const w0=wave(center-spread),w1=wave(center+spread);
  const y0=-d-a('ffdYAmp')-Math.max(w0,w1), y1=d+a('ffdYAmp')-Math.min(w0,w1);
  const zb=1+a('ffdZAmp')+d*a('zDetailScale');
  const matrix=foundationRotationMatrix(pose),aspect=rect.width/rect.height;
  const ys=[],zs=[];
  for(const x of [-aspect,aspect])for(const y of [y0,y1])for(const z of [-zb,zb]){
    const xx=x*pose.scaleX,yy=y*pose.scaleY,zz=z*pose.scaleZ;
    ys.push(matrix[1]*xx+matrix[4]*yy+matrix[7]*zz+pose.positionY);
    zs.push(matrix[2]*xx+matrix[5]*yy+matrix[8]*zz+pose.positionZ);
  }
  const projectZ=z=>clamp((z-.15)*Math.max(.01,pose.maxZ-pose.minZ)/2+(pose.minZ+pose.maxZ)/2,pose.minZ,pose.maxZ);
  const factors=[Math.min(...zs),Math.max(...zs)].map(z=>
    (1+(pose.cameraDistance/Math.max(.45,pose.cameraDistance-projectZ(z))-1)*pose.perspectiveStrength)*2.65/Math.max(.45,pose.cameraDistance));
  const projected=[];for(const y of [Math.min(...ys),Math.max(...ys)])for(const f of factors)projected.push(y*f);
  // Padding covers optical edge treatment and conservative numerical roundoff.
  return { top:rect.top+(1-Math.max(...projected))*rect.height/2-14,
    bottom:rect.top+(1-Math.min(...projected))*rect.height/2+14 };
}

export function narrativeSlot(stage, viewport, band) {
  const top=82,bottom=viewport.height-64;
  const above={top,height:Math.max(0,Math.min(bottom,band.top-12)-top)};
  const below={top:Math.max(top,band.bottom+12),height:Math.max(0,bottom-Math.max(top,band.bottom+12))};
  const preferred=stage===1?below:above,other=stage===1?above:below;
  const region=preferred.height>=140?preferred:(other.height>preferred.height?other:preferred);
  const left=viewport.width>1000?280:18,right=viewport.width>1000?48:18;
  const width=Math.max(1,Math.min(650,viewport.width-left-right));
  return { ...region,left:stage===0?left:Math.max(left,viewport.width-right-width),width,
    compact:region.height<300||viewport.width<600 };
}

export function narrativeFrame(localY, distance, count, reduced=false) {
  const total=distance*count;
  // The sculpture-side card enters and exits ONCE per editorial stage.
  // Reading pages dissolve inside that stationary card, without reintroducing
  // its heading or restarting its entrance at every paragraph boundary.
  const ramp=Math.min(distance*.6,total*.22);
  const reading=clamp((localY-ramp)/Math.max(1,total-2*ramp)*count,0,count-1);
  const index=Math.floor(reading);
  const blend=index<count-1?smoother((reading-index-.72)/.28):0;
  if(localY<0||localY>=total)return {index,blend,alpha:0,enter:0,exit:1};
  if(reduced)return {index,blend:0,alpha:1,enter:1,exit:0};
  const enter=smoother(localY/ramp),exit=smoother((localY-total+ramp)/ramp);
  return {index,blend,alpha:enter*(1-exit),enter,exit};
}
