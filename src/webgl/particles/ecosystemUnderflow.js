// Broad native-particle current. No live-wave avoidance, contour clamp,
// boundary mask or wave-shaped surface: positions occupy a loose 3D volume.
export function createEcosystemUnderflowTarget(count) {
  const positions=new Float32Array(count*3);
  const hash=(i,s)=>{const v=Math.sin((i+1)*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
  for(let i=0;i<count;i++){
    const x=(hash(i,1)-.5)*9.2,depth=hash(i,2),volume=hash(i,3);
    positions[i*3]=x;
    // A wide vertical distribution with only gentle large-scale curvature.
    // The center stays populated; no particles are pushed out toward edges.
    // Loose rounded volume, not a ribbon surface or a collision boundary.
    // The long tails continue beyond the viewport before recycling.
    positions[i*3+1]=-.76-volume*.54+.38*(Math.sqrt(1+(x/1.75)**2)-1);
    positions[i*3+2]=-.90+depth*1.25-.075*x*x;
  }
  return positions;
}
