/** D5.2 correction: two broad native-particle ribbons, explicit edge fibers,
 * cross-weave and braided conduit. Closed material paths, continuous axial turn.
 * Tables/identities are immutable; only the original engine clock advances them. */
const TAU=Math.PI*2,RESOLUTION=1536,STRIDE=(RESOLUTION+1)*3;
export const ETL_WEAVE=Object.freeze({ribbons:2,longitudinalLanes:40,crossLanes:16,
 arms:4,armLanes:5,conduitLanes:12,length:11,axialPeriod:64});
const hash=(i,s=0)=>{let n=Math.imul(i+1,374761393)^Math.imul(s+11,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
const paths=[],groups=[[],[],[],[],[]];
function add(group,p){groups[group].push(paths.length);paths.push(p);}
for(let family=0;family<2;family++){
 for(let lane=0;lane<40;lane++)add(0,{family,kind:0,lane,lanes:40,speed:.0035+family*.0003});
 for(let side=0;side<2;side++)for(let fiber=0;fiber<3;fiber++)add(1,{family,kind:1,lane:side,lanes:2,fiber,speed:.0037+family*.0003});
 for(let direction=0;direction<2;direction++)for(let lane=0;lane<16;lane++)add(2,{family,kind:2,lane,lanes:16,direction,speed:.0038+family*.0002});
}
for(let lane=0;lane<12;lane++)add(3,{family:lane%2,kind:3,lane,lanes:12,speed:.0085+lane*.00009});
for(let arm=0;arm<4;arm++)for(let lane=0;lane<5;lane++)add(4,{family:arm%2,kind:4,lane,lanes:5,arm,speed:.0026+arm*.00015});
export const ETL_PATH_COUNT=paths.length;
function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
function pathPoint(p,s,out,o){
 const q=-Math.cos(s*TAU),k=.24;
 // Slow material in the visible central span, fast return at remote ends.
 // Unlike the old cosine distribution this spends particles on the sculpture.
 const x=5.5*k*q/Math.sqrt(1-(1-k*k)*q*q);
 const end=1-smooth(4.1,5.5,Math.abs(x));
 const lane=p.lane/(p.lanes-1)*2-1;
 const turn=s>.5?Math.PI:0;
 const axisY=.08*Math.sin(x*.68),axisZ=.075*Math.cos(x*.55);
 const phase=x*2.05+p.family*Math.PI+turn+.16*Math.sin(x*.9);
 const radius=(.46+.055*Math.cos(x*.85+p.family*.8))*end;
 const width=(.20+.035*Math.cos(x*1.1))*end;
 let across=lane,y,z;
 if(p.kind===1)across=lane+(p.fiber-1)*.012;
 if(p.kind===2)across=Math.sin(x*(p.direction?6.4:-6.4)+p.lane/p.lanes*TAU);
 if(p.kind<=2){
  // Tangential sheet width, not a stack of concentric empty helices.
  const radial=radius+across*.045*end;
  y=axisY+Math.cos(phase)*radial-Math.sin(phase)*across*width;
  z=axisZ+Math.sin(phase)*radial+Math.cos(phase)*across*width;
 }else if(p.kind===3){
  const a=x*3.5+lane*Math.PI+turn,r=(.085+.035*Math.sin(x*.9+p.lane))*end;
  y=axisY+Math.cos(a)*r;z=axisZ+Math.sin(a)*r;
 }else{
  // Satellite arms share the main ribbon's central crossing and open outward.
  const bow=.68*Math.sin(x*.78)*(1-Math.exp(-x*x)) *end;
  const a=phase*.62+(p.family*Math.PI+turn)*.38;
  y=axisY+Math.cos(a)*(radius+lane*.024*end)+(p.arm<2?1:-1)*bow;
  z=axisZ+Math.sin(a)*(radius+lane*.024*end)+bow*(p.arm%2?-.4:.4);
 }
 out[o]=x;out[o+1]=y;out[o+2]=z;
}
let table;
function pathTable(){
 if(table)return table;table=new Float32Array(paths.length*STRIDE);
 for(let p=0;p<paths.length;p++)for(let k=0;k<=RESOLUTION;k++)pathPoint(paths[p],k/RESOLUTION,table,p*STRIDE+k*3);
 return table;
}
const familyGroups=groups.map(g=>[g.filter(p=>paths[p].family===0),g.filter(p=>paths[p].family===1)]);
const fields=new Map();
function field(count){
 let f=fields.get(count);if(f)return f;f={phase:new Float32Array(count),path:new Uint16Array(count)};
 for(let i=0;i<count;i++){
  const role=i%100,group=role<58?0:role<78?1:role<92?2:role<97?3:4;
  const family=Math.floor(i/100)%2;
  const pool=familyGroups[group][family];
  f.path[i]=pool[Math.floor(hash(i,24)*pool.length)];f.phase[i]=hash(i,1);
 }
 fields.set(count,f);return f;
}
/** Same anchored longitudinal axis for particles, ribbons, lattice and arms. */
export function etlAxialAngle(time){return time*TAU/ETL_WEAVE.axialPeriod;}
export function buildETLWeaveTarget(state,output,time=0){
 const f=field(state.particleCount),data=pathTable(),angle=etlAxialAngle(time);
 const c=Math.cos(angle),s=Math.sin(angle),tilt=.28,ct=Math.cos(tilt),st=Math.sin(tilt);
 const breath=1+.009*Math.sin(time*.17);
 for(let i=0;i<state.particleCount;i++){
  const p=f.path[i],phase=((f.phase[i]+time*paths[p].speed)%1+1)%1,at=phase*RESOLUTION,k=Math.floor(at),a=at-k,j=p*STRIDE+k*3,o=i*3;
  const x=data[j]+(data[j+3]-data[j])*a;
  const y=(data[j+1]+(data[j+4]-data[j+1])*a)*breath;
  const z=(data[j+2]+(data[j+5]-data[j+2])*a)*breath;
  const ry=y*c-z*s,rz=y*s+z*c;
  output[o]=x*ct-ry*st;output[o+1]=x*st+ry*ct;output[o+2]=rz*1.14;
 }
 return output;
}
export function createETLWeaveTarget(count){return buildETLWeaveTarget({particleCount:count},new Float32Array(count*3),0);}

/** Static local-space hairlines reinforce the particle mesh, never a solid skin.
 * Axial motion is applied by the GPU with the same transform as the particles. */
export function createETLFilamentGeometry(){
 const selected=paths.filter(p=>p.kind===0?p.lane%4===0:p.kind===1?p.fiber===1:p.kind===2?p.lane%2===0:p.kind===3?p.lane%2===0:p.lane%2===0);
 const segments=256,count=selected.length*segments*2;
 const positions=new Float32Array(count*3),styles=new Float32Array(count*3);
 let vertex=0;
 for(const p of selected)for(let j=0;j<segments;j++)for(let end=0;end<2;end++){
  pathPoint(p,(j+end)/segments,positions,vertex*3);
  styles.set([p.family,p.kind===1?.28:p.kind===2?.20:p.kind===0?.12:p.kind===3?.17:.18,p.kind],vertex*3);vertex++;
 }
 return {positions,styles,count};
}
