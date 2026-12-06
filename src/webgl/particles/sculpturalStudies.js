/** D5.1 composition studies, sampled once into the existing stable target slots.
 * Coordinates are world XYZ. No new render loop, simulation, or particle count.
 * ETL's future axial rotation is intentionally NOT applied in this delivery. */
const TAU = Math.PI * 2;
export const ETL_STUDY = Object.freeze({ turns: 2.8, vertebrae: 27,
  futureAxialRotationRadians: 0.035, futureAxialPeriodSeconds: 90 });
export function spinalAxis(t) {
  return [(t - .5) * 2.6 + .03, .16 * Math.sin(t * TAU - .65) - .34 * (t - .5),
    .20 * Math.sin(t * Math.PI + .4)];
}
function alongSpine(t, y, z) {
  const p = spinalAxis(t);
  return [p[0], p[1] + y * .96 - z * .28, p[2] + y * .28 + z * .96];
}
export function sampleSpinalStudy(i, u, v, w) {
  const kind = i % 20;
  const taper = .25 + .75 * Math.pow(Math.sin(Math.PI * u), .52);
  const radius = .39 * taper;
  const phase = u * TAU * ETL_STUDY.turns;
  if (kind < 9) { // Two continuous helices; distinct from the articulated core.
    const a = phase + (i % 2) * Math.PI;
    const tube = (v - .5) * .038;
    return alongSpine(u, Math.cos(a) * (radius + tube), Math.sin(a) * (radius + tube));
  }
  if (kind < 14) { // Repeated vertebral arches fused to the same curved axis.
    const t = (Math.floor(u * ETL_STUDY.vertebrae) + .5) / ETL_STUDY.vertebrae;
    const a = v * TAU, r = (.105 + .045 * Math.cos(a * 3)) * (.55 + .45 * Math.sin(Math.PI*t));
    return alongSpine(t + (w - .5) * .013, Math.cos(a) * r, Math.sin(a) * r * .85);
  }
  if (kind < 18) { // Paired rungs / ribs physically terminate on the DNA strands.
    const t = Math.round(u * 54) / 54, a = t * TAU * ETL_STUDY.turns;
    const r = .39 * (.25 + .75 * Math.pow(Math.sin(Math.PI*t), .52));
    const across = (v * 2 - 1) * r;
    return alongSpine(t, Math.cos(a) * across, Math.sin(a) * across + Math.sin(v*Math.PI)*.024);
  }
  // Reserved inner conduit: future continuous axial circulation follows this.
  return alongSpine(u, Math.cos(v*TAU) * .025 * w, Math.sin(v*TAU) * .025 * w);
}
// Explicit connected graph. Hero and supporting somas occupy different depths;
// lower-left editorial space is intentionally quieter, never a brain outline.
export const NEURAL_NODES = Object.freeze([
  [.55,.10,.53,.19], [-.65,.62,-.48,.095], [-.28,-.64,-.22,.085],
  [1.45,.67,-.70,.075], [1.62,-.52,.02,.105], [-1.65,.22,-.92,.065],
  [.14,.94,-.86,.06], [.72,-.91,-.78,.065], [-.96,.04,-.52,.028],
  [1.04,.36,.12,.035], [.15,-.29,.15,.035],
].map(p=>Object.freeze(p.map(v=>v*.8))));
export const NEURAL_EDGES = Object.freeze([
  [0,8],[8,1],[8,5],[0,9],[9,3],[9,6],[0,10],[10,2],[10,7],[0,4],[1,6],[4,7],
].map(Object.freeze));
const paths = NEURAL_EDGES.map(([a,b], index) => {
  const start=NEURAL_NODES[a], end=NEURAL_NODES[b];
  const dx=end[0]-start[0], dy=end[1]-start[1], dz=end[2]-start[2];
  const l=Math.hypot(dx,dy,dz), nx=-dy/Math.hypot(dx,dy), ny=dx/Math.hypot(dx,dy);
  return {start,end,l,nx,ny,dx,dy,dz,bow: index%2 ? .09 : -.11};
});
export function sampleNeuralStudy(i,u,v,w) {
  if(i%10<3){
    const n=NEURAL_NODES[i%10===0 ? 0 : 1+(i%7)];
    const angle=v*TAU, h=u*2-1, cross=Math.sqrt(1-h*h);
    const r=n[3]*(.83+.17*Math.cos(angle*5+h*2));
    return [n[0]+Math.cos(angle)*cross*r*1.25,n[1]+h*r,n[2]+Math.sin(angle)*cross*r*.8];
  }
  const p=paths[Math.floor(w*paths.length)];
  // Broad dendrite roots narrow into long neurites. Bow vanishes at BOTH ends.
  const fold=Math.sin(Math.PI*u), a=v*TAU;
  const radius=.007+.045*Math.exp(-u*14)+.025*Math.exp(-(1-u)*16);
  const curl=fold*p.bow;
  return [p.start[0]+p.dx*u+p.nx*(curl+Math.cos(a)*radius),
    p.start[1]+p.dy*u+p.ny*(curl+Math.cos(a)*radius),
    p.start[2]+p.dz*u+Math.sin(a)*radius+fold*.055*Math.sin(u*TAU)];
}
