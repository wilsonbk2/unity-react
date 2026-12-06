/** Database only: five authored ports per cell own the branch topology.
 * Particle tissue, fibers, transport and electricity share these same curves. */
const TAU=Math.PI*2, RES=256;
export const NEURAL_NODE_CAPACITY=64;
export const neuralHash=(i,s=0)=>{let n=Math.imul(i+1,374761393)^Math.imul(s+11,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;};
const cell=(x,y,z,r)=>({p:[x,y,z],radius:r,kind:'cell'});
export const NEURONS=[
 cell(-.66,.10,.16,.30),cell(1.52,.72,-.48,.22),cell(-1.78,-.65,-.32,.21),
 cell(-.03,-.92,-.65,.20),cell(-.78,1.01,-.75,.19),
 cell(2.4,-.85,-1.65,.14),cell(-2.65,1.20,-1.60,.14),
 cell(.66,.12,-2.45,.12),cell(1.25,-1.80,-2.05,.13),
 cell(-1.55,.63,-2.5,.12),cell(-3.65,-1.80,-1.35,.14),cell(3.8,1.7,-1.7,.14),
];
export const SYNAPSES=[
 {a:[.65,-.32,.35],b:[.98,-.40,.32],radius:.092,from:0,to:5},
 {a:[.32,.85,-.75],b:[.55,.80,-.78],radius:.060,from:4,to:1},
];
export const NEURAL_NODES=[...NEURONS],NEURAL_EDGES=[];
const addNode=(p,radius=0,kind='junction')=>{NEURAL_NODES.push({p,radius,kind});return NEURAL_NODES.length-1;};
const unit=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const mix=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t);
const dot=(a,b)=>a.reduce((sum,x,j)=>sum+x*b[j],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function neuralTerminalAxis(id){
 const n=NEURAL_NODES[id],gap=SYNAPSES.find(g=>g.aNode===id||g.bNode===id);
 if(!gap)return [1,0,0];
 const other=gap.aNode===id?gap.b:gap.a,axis=other.map((v,j)=>v-n.p[j]);
 // Only the prominent receiving face gains a restrained camera-facing tilt.
 if(gap===SYNAPSES[0])axis[2]=gap.bNode===id?.065:.025;
 return unit(axis);
}
export function neuralTerminalTip(id){const n=NEURAL_NODES[id],axis=neuralTerminalAxis(id);return n.p.map((v,j)=>v+axis[j]*n.radius*1.20);}

export const neuralLobeAngle=(id,k)=>TAU*k/5+.22+id*.19+.08*Math.sin(k*1.6+id);
export function neuralBodyPoint(id,az,cz,fill,out=[0,0,0]){
 const n=NEURAL_NODES[id],sn=Math.sqrt(Math.max(0,1-cz*cz)),terminal=n.kind==='terminal';
 let lobe=.62;
 if(terminal)lobe=1+.055*Math.sin(az*3+cz*2);
 else for(let k=0;k<5;k++)lobe+=(.91+.10*Math.sin(id+k*1.7))*Math.pow(Math.max(0,Math.cos(az-neuralLobeAngle(id,k))),20)*Math.pow(sn,1.5);
 if(terminal){
  const axis=neuralTerminalAxis(id),normal=unit([-axis[1],axis[0],0]),binormal=[axis[1]*normal[2]-axis[2]*normal[1],axis[2]*normal[0]-axis[0]*normal[2],axis[0]*normal[1]-axis[1]*normal[0]];
  const axial=Math.cos(az)*sn,swelling=.62+.38*Math.max(0,Math.min(1,(axial+.8)/1.3));
  for(let j=0;j<3;j++)out[j]=n.p[j]+n.radius*fill*(axis[j]*(axial*1.38-.18)+normal[j]*Math.sin(az)*sn*swelling+binormal[j]*cz*swelling*.91);
  return out;
 }
 const r=n.radius*fill*lobe;
 let x=Math.cos(az)*sn*r*(terminal?1.15:1.07),y=Math.sin(az)*sn*r*.92,z=cz*n.radius*fill*(terminal?.90:.53);
 const yaw=terminal?-.1:.32*Math.sin(id*.9),pitch=terminal?.08:.30*Math.cos(id*.7);
 [x,z]=[x*Math.cos(yaw)+z*Math.sin(yaw),-x*Math.sin(yaw)+z*Math.cos(yaw)];
 [y,z]=[y*Math.cos(pitch)-z*Math.sin(pitch),y*Math.sin(pitch)+z*Math.cos(pitch)];
 out[0]=n.p[0]+x;out[1]=n.p[1]+y;out[2]=n.p[2]+z;return out;
}
// Ports are actual lobe tips. No connector can choose an unrelated body point.
export const NEURAL_PORTS=NEURONS.flatMap((n,id)=>Array.from({length:5},(_,k)=>{
 const tip=neuralBodyPoint(id,neuralLobeAngle(id,k),0,1),dir=unit(tip.map((v,j)=>v-n.p[j]));
 return {node:id,lobe:k,tip,dir};
}));
function addEdge(a,b,width=.018,kind='branch',portA=null,portB=null){
 const A=NEURAL_NODES[a].p,B=NEURAL_NODES[b].p,id=NEURAL_EDGES.length;
 const start=portA?.tip||A,end=portB?.tip||B,delta=end.map((v,j)=>v-start[j]),length=Math.hypot(...delta);
 const da=portA?.dir||unit(delta),db=portB?.dir||unit(delta.map(v=>-v));
 const handle=Math.min(.95,Math.max(.13,length*.32));
 const c=start.map((v,j)=>v+da[j]*handle),d=end.map((v,j)=>v+db[j]*handle);
 if(!portA&&!portB&&kind!=='gap'){
  const sweep=unit([-delta[1],delta[0],.25*length]);
  for(let j=0;j<3;j++){c[j]+=sweep[j]*length*.16;d[j]+=sweep[j]*length*.16;}
 }
 NEURAL_EDGES.push({a,b,c,d,start,end,portA,portB,width,kind,id});return id;
}
const available=new Set(NEURAL_PORTS);
// Reserve the two illustrated synaptic routes, with roots still assigned by direction.
function takePort(id,toward){
 const n=NEURAL_NODES[id],direction=unit(toward.map((v,j)=>v-n.p[j]));
 const candidates=[...available].filter(p=>p.node===id).sort((a,b)=>b.dir.reduce((sum,v,j)=>sum+v*direction[j],0)-a.dir.reduce((sum,v,j)=>sum+v*direction[j],0));
 available.delete(candidates[0]);return candidates[0];
}
for(const gap of SYNAPSES){
 const pa=takePort(gap.from,gap.a),pb=takePort(gap.to,gap.b);
 gap.aNode=addNode(gap.a,gap.radius,'terminal');gap.bNode=addNode(gap.b,gap.radius*.94,'terminal');
 gap.incoming=addEdge(gap.from,gap.aNode,.024,'branch',pa);
 gap.edge=addEdge(gap.aNode,gap.bNode,.004,'gap');
 gap.outgoing=addEdge(gap.bNode,gap.to,.023,'branch',null,pb);
 if(gap===SYNAPSES[0]){NEURAL_EDGES[gap.outgoing].neckDirection=neuralTerminalAxis(gap.bNode).map(v=>-v);NEURAL_EDGES[gap.incoming].endDirection=neuralTerminalAxis(gap.aNode);}
}
function cost(a,b){
 if(a.node===b.node)return 1e6;
 const d=b.tip.map((v,j)=>v-a.tip[j]),length=Math.hypot(...d),u=unit(d);
 const alignment=a.dir.reduce((v,x,j)=>v+x*u[j],0)-b.dir.reduce((v,x,j)=>v+x*u[j],0);
 return length*.42+(2-alignment)*2.8+Math.max(0,.6-length)*4;
}
const remaining=[...available],pairs=[];
while(remaining.length){
 const a=remaining.shift();let best=0;
 for(let j=1;j<remaining.length;j++)if(cost(a,remaining[j])<cost(a,remaining[best]))best=j;
 pairs.push([a,remaining.splice(best,1)[0]]);
}
// Deterministic pairing relaxation avoids a greedy final long, folded connector.
for(let pass=0;pass<12;pass++)for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
 const [a,b]=pairs[i],[c,d]=pairs[j],old=cost(a,b)+cost(c,d);
 if(cost(a,c)+cost(b,d)<old-.001){pairs[i]=[a,c];pairs[j]=[b,d];}
 else if(cost(a,d)+cost(b,c)<old-.001){pairs[i]=[a,d];pairs[j]=[b,c];}
}
for(const [a,b]of pairs)addEdge(a.node,b.node,a.node===0||b.node===0?.026:a.node<5||b.node<5?.018:.011,'branch',a,b);
function cubic(A,C,D,B,t,out){const u=1-t;for(let j=0;j<3;j++)out[j]=u*u*u*A[j]+3*u*u*t*C[j]+3*u*t*t*D[j]+t*t*t*B[j];return out;}
function rawCurve(e,t,out){
 const A=NEURAL_NODES[e.a].p,B=NEURAL_NODES[e.b].p,lead=e.portA?.12:0,trail=e.portB?.12:0;
 if(lead&&t<lead)return cubic(A,mix(A,e.start,.33),mix(A,e.start,.67),e.start,t/lead,out);
 if(trail&&t>1-trail)return cubic(e.end,mix(e.end,B,.33),mix(e.end,B,.67),B,(t-1+trail)/trail,out);
 return cubic(e.start,e.c,e.d,e.end,(t-lead)/(1-lead-trail),out);
}
// Fine collaterals are real graph branches. Splits use sampled local tangents;
// retain the parent's parametric curve exactly, eliminating split-path kinks.
function split(edgeIndex,t){
 const e=NEURAL_EDGES[edgeIndex],source=e.source||{...e},u0=e.u0??0,u1=e.u1??1,u=u0+(u1-u0)*t;
 const point=evaluate(source,u,[0,0,0]),node=addNode(point),oldB=e.b;
 NEURAL_NODES[node].attachment={source,u};
 const second={...e,id:NEURAL_EDGES.length,a:node,b:oldB,source,u0:u,u1,portA:null};
 e.b=node;e.portB=null;e.source=source;e.u0=u0;e.u1=u;
 NEURAL_EDGES.push(second);return node;
}
function evaluate(e,t,out){
 if(e.source)return evaluate(e.source,e.u0+(e.u1-e.u0)*t,out);
 rawCurve(e,t,out);
 if(e.neckDirection&&t<.20){
  const derivative=e.c.map((v,j)=>(v-e.start[j])*3/(e.portB?.88:1)),speed=Math.hypot(...derivative);
  const f=t*Math.pow(1-t/.20,3);for(let j=0;j<3;j++)out[j]+=(e.neckDirection[j]*speed-derivative[j])*f;
 }
 if(e.endDirection&&t>.80){const derivative=e.end.map((v,j)=>(v-e.d[j])*3/(e.portA?.88:1)),speed=Math.hypot(...derivative),q=1-t,f=-q*Math.pow(1-q/.20,3);for(let j=0;j<3;j++)out[j]+=(e.endDirection[j]*speed-derivative[j])*f;}
 if(e.depthBend)out[2]+=e.depthBend*16*t*t*(1-t)*(1-t);
 return out;
}
function tangentAt(source,u){const lo=Math.max(0,u-.0001),hi=Math.min(1,u+.0001),a=evaluate(source,lo,[0,0,0]),b=evaluate(source,hi,[0,0,0]);return unit(b.map((v,j)=>v-a[j]));}
function attachCollateral(e){
 const travel=e.end.map((v,j)=>v-e.start[j]),handle=Math.min(.65,Math.max(.12,Math.hypot(...travel)*.28));
 for(const [id,end]of [[e.a,0],[e.b,1]]){
  const attachment=NEURAL_NODES[id].attachment;if(!attachment)continue;
  let tangent=tangentAt(attachment.source,attachment.u);if(dot(tangent,travel)<0)tangent=tangent.map(v=>-v);
  if(end)e.d=e.end.map((v,j)=>v-tangent[j]*handle);
  else e.c=e.start.map((v,j)=>v+tangent[j]*handle);
 }
 e.joined=true;
}
const trunks=NEURAL_EDGES.filter(e=>e.kind!=='gap').map(e=>e.id);
for(let i=0;i<12;i++){
 const a=split(trunks[(i*2)%trunks.length],.44),b=split(trunks[(i*2+7)%trunks.length],.62);
 const id=addEdge(a,b,.0065);const e=NEURAL_EDGES[id];
 // Gentle depth weave, bounded by endpoint distance; no long reversing handles.
 const length=Math.hypot(...e.end.map((v,j)=>v-e.start[j]));
 e.c[2]+=.14*Math.sin(i)*Math.min(1,length);e.d[2]-=.12*Math.cos(i)*Math.min(1,length);
 attachCollateral(e);
}
// Preserve the approved longitudinal sampling density when adding further splits.
for(const e of NEURAL_EDGES)e.samplingSpan=(e.u1??1)-(e.u0??0);
// Five fine connected back-field routes; no added neuron bodies or new roots.
// All start/end on existing deep trunks. Interior depth bends have zero end slope.
const backgroundParents=trunks.filter(id=>{
 const e=NEURAL_EDGES[id];return e.kind!=='gap'&&Math.min(NEURAL_NODES[e.a].p[2],NEURAL_NODES[e.b].p[2])<-.9;
});
const backgroundEdges=[];
for(let i=0;i<5;i++){
 const first=backgroundParents[(i*2)%backgroundParents.length],second=backgroundParents[(i*2+5)%backgroundParents.length];
 const a=split(first,.27+i*.035),b=split(second,.68-i*.025),id=addEdge(a,b,.0045);
 const e=NEURAL_EDGES[id];e.background=true;e.depthBend=-.45-i*.105;attachCollateral(e);backgroundEdges.push(id);
}
// Exactly one additional, small deep synapse is grafted between two back-field trunks.
{
 const left=backgroundEdges.slice().sort((a,b)=>evaluate(NEURAL_EDGES[a],.5,[0,0,0])[0]-evaluate(NEURAL_EDGES[b],.5,[0,0,0])[0]);
 const from=split(left[0],.46),to=split(left[1],.55);
 const A=NEURAL_NODES[from].p,B=NEURAL_NODES[to].p,center=mix(A,B,.52);
 center[0]=-2.35;center[1]=.23;center[2]=-3.55;
 const gap={a:[center[0]-.13,center[1]+.025,center[2]+.02],b:[center[0]+.13,center[1]-.025,center[2]-.02],radius:.046,from,to,distant:true};
 SYNAPSES.push(gap);gap.aNode=addNode(gap.a,gap.radius,'terminal');gap.bNode=addNode(gap.b,gap.radius*.94,'terminal');
 gap.incoming=addEdge(from,gap.aNode,.006);NEURAL_EDGES[gap.incoming].background=true;attachCollateral(NEURAL_EDGES[gap.incoming]);
 gap.edge=addEdge(gap.aNode,gap.bNode,.002,'gap');NEURAL_EDGES[gap.edge].background=true;
 gap.outgoing=addEdge(gap.bNode,to,.006);NEURAL_EDGES[gap.outgoing].background=true;attachCollateral(NEURAL_EDGES[gap.outgoing]);
}
// A sparse connected far field, grafted onto existing background junctions.
// These tiny intersections have no additional neuron bodies or primary roots.
const farPoints=[[-5.5,2.9,-7.5],[-2.1,1.8,-6.3],[2.8,3.0,-8.1],[5.9,-2.7,-7.2],[-3.6,-3.1,-7.7],[-.2,-1.5,-6.0]];
const farNodes=farPoints.map(p=>addNode(p));
const farOrder=[0,1,2,3,5,4],farDirections=new Map(farOrder.map((id,i)=>[farNodes[id],unit(farPoints[farOrder[(i+1)%6]].map((v,j)=>v-farPoints[farOrder[(i+5)%6]][j]))]));
function alignFar(e){const travel=e.end.map((v,j)=>v-e.start[j]),handle=Math.min(1.4,Math.hypot(...travel)*.32);for(const [id,end]of [[e.a,0],[e.b,1]]){let dir=farDirections.get(id);if(!dir)continue;if(dot(dir,travel)<0)dir=dir.map(v=>-v);if(end)e.d=e.end.map((v,j)=>v-dir[j]*handle);else e.c=e.start.map((v,j)=>v+dir[j]*handle);}}
const farPairs=[[0,1],[1,2],[2,3],[3,5],[5,4],[4,0],[1,5]];
for(const [a,b]of farPairs){const id=addEdge(farNodes[a],farNodes[b],.006);const e=NEURAL_EDGES[id];e.background=true;e.extreme=true;alignFar(e);}
for(const [edgeIndex,farIndex]of [[0,0],[2,2],[4,4]]){
 const parent=NEURAL_EDGES[backgroundEdges[edgeIndex]],id=addEdge(parent.a,farNodes[farIndex],.006);
 const e=NEURAL_EDGES[id];e.background=true;e.extreme=true;attachCollateral(e);alignFar(e);
}
export const NEURAL_ADJACENCY=NEURAL_NODES.map(()=>[]);
for(const e of NEURAL_EDGES){NEURAL_ADJACENCY[e.a].push(e.id);NEURAL_ADJACENCY[e.b].push(e.id);}
// Canonical sources retain their complete radius, frame and strand phase.
// Split segments sample these values instead of restarting them at each join.
for(const e of NEURAL_EDGES)if(!e.source){e.source={...e};e.u0=0;e.u1=1;}
const sources=new Set(NEURAL_EDGES.map(e=>e.source));
function profile(source,u){
 const a=NEURAL_NODES[source.a],b=NEURAL_NODES[source.b];
 const root=n=>n.kind==='cell'?n.radius*.45:n.kind==='terminal'?n.radius*.48:source.width;
 let radius=source.width*(.78+.12*Math.sin(u*TAU*2+source.id))+root(a)*Math.exp(-u*source.length/Math.max(.1,a.radius*.9))+root(b)*Math.exp(-(1-u)*source.length/Math.max(.1,b.radius*.9));
 if(source.joined)for(const [node,dist]of [[a,u*source.length],[b,(1-u)*source.length]]){
  const at=node.attachment;if(at&&dist<.18){const parent=profile(at.source,at.u);radius+=(parent-radius)*(1-smooth(dist/.18));}
 }
 return radius;
}
function prepareSource(source){
 if(source.prepared)return;
 if(source.joined)for(const id of [source.a,source.b]){const parent=NEURAL_NODES[id].attachment?.source;if(parent)prepareSource(parent);}
 source.raw=Array.from({length:RES+1},(_,k)=>evaluate(source,k/RES,[0,0,0]));source.distance=[0];source.length=0;
 for(let k=1;k<=RES;k++){source.length+=Math.hypot(...source.raw[k].map((v,j)=>v-source.raw[k-1][j]));source.distance.push(source.length);}
 source.frames=new Float32Array((RES+1)*3);
 const startAttachment=source.joined?NEURAL_NODES[source.a].attachment:null;
 let normal=startAttachment?frameAt(startAttachment.source,startAttachment.u):[0,0,1];
 for(let k=0;k<=RES;k++){
  const dir=tangentAt(source,k/RES),d=dot(normal,dir);normal=normal.map((v,j)=>v-dir[j]*d);
  if(Math.hypot(...normal)<.00001)normal=cross(dir,Math.abs(dir[1])<.8?[0,1,0]:[1,0,0]);
  normal=unit(normal);source.frames.set(normal,k*3);
 }
 // Match the receiving frame gradually, never with an endpoint orientation jump.
 const endAttachment=source.joined?NEURAL_NODES[source.b].attachment:null;
 if(endAttachment){
  const dir=tangentAt(source,1),target=frameAt(endAttachment.source,endAttachment.u),current=Array.from(source.frames.subarray(RES*3));
  const angle=Math.atan2(dot(cross(current,target),dir),dot(current,target));
  for(let k=0;k<=RES;k++){const t=k/RES,axis=tangentAt(source,t),n=Array.from(source.frames.subarray(k*3,k*3+3)),b=cross(axis,n),turn=angle*smooth(t);source.frames.set(n.map((v,j)=>v*Math.cos(turn)+b[j]*Math.sin(turn)),k*3);}
 }
 source.prepared=true;
}
function frameAt(source,u){
 const f=Math.max(0,Math.min(1,u))*RES,k=Math.min(RES-1,Math.floor(f)),w=f-k;
 return unit([0,1,2].map(j=>source.frames[k*3+j]+(source.frames[(k+1)*3+j]-source.frames[k*3+j])*w));
}
for(const source of sources)prepareSource(source);
for(const e of NEURAL_EDGES){
 const source=e.source||e,u0=e.u0??0,u1=e.u1??1,raw=[],distance=[0];let length=0;
 for(let i=0;i<=RES;i++){const point=evaluate(source,u0+(u1-u0)*i/RES,[0,0,0]);raw.push(point);if(i){length+=Math.hypot(...point.map((v,j)=>v-raw[i-1][j]));distance.push(length);}}
 e.length=length;e.table=new Float32Array((RES+1)*3);e.frames=new Float32Array((RES+1)*3);e.radii=new Float32Array(RES+1);e.phases=new Float32Array(RES+1);let cursor=0;
 for(let i=0;i<=RES;i++){
  const wanted=i/RES*length;while(cursor<RES-1&&distance[cursor+1]<wanted)cursor++;
  const a=(wanted-distance[cursor])/Math.max(1e-8,distance[cursor+1]-distance[cursor]),u=u0+(u1-u0)*(cursor+a)/RES;
  for(let j=0;j<3;j++)e.table[i*3+j]=raw[cursor][j]+(raw[cursor+1][j]-raw[cursor][j])*a;
  const dir=tangentAt(source,u),normal=frameAt(source,u),d=dot(normal,dir);e.frames.set(unit(normal.map((v,j)=>v-dir[j]*d)),i*3);
  e.radii[i]=profile(source,u);e.phases[i]=u;
 }
}
export function sampleNeuralEdge(id,t,out=[0,0,0]){
 const e=NEURAL_EDGES[id],f=Math.max(0,Math.min(1,t))*RES,k=Math.min(RES-1,Math.floor(f)),a=f-k;
 for(let j=0;j<3;j++)out[j]=e.table[k*3+j]+(e.table[(k+1)*3+j]-e.table[k*3+j])*a;return out;
}
const branches=NEURAL_EDGES.filter(e=>e.kind!=='gap'&&!e.background);
const distantBranches=branches.filter(e=>NEURAL_NODES[e.a].p[2]<-.6&&NEURAL_NODES[e.b].p[2]<-.6);
const branchCDF=[];let mass=0;for(const e of branches){mass+=e.length*(e.width+.012);branchCDF.push(mass);}
function chooseEdge(v){let n=0;while(n<branchCDF.length-1&&v*mass>branchCDF[n])n++;return branches[n];}
function radiusAt(e,t){const f=Math.max(0,Math.min(1,t))*RES,k=Math.min(RES-1,Math.floor(f));return e.radii[k]+(e.radii[k+1]-e.radii[k])*(f-k);}
function phaseAt(e,t){const f=t*RES,k=Math.min(RES-1,Math.floor(f));return e.phases[k]+(e.phases[k+1]-e.phases[k])*(f-k);}
export function neuralBranchPoint(id,t,angle,fraction,out=[0,0,0]){
 const e=NEURAL_EDGES[id],p=sampleNeuralEdge(id,t),q=sampleNeuralEdge(id,Math.min(1,t+.002));
 if(t>.998){sampleNeuralEdge(id,Math.max(0,t-.002),q);for(let j=0;j<3;j++)q[j]=2*p[j]-q[j];}
 const dir=unit(q.map((v,j)=>v-p[j])),f=t*RES,k=Math.min(RES-1,Math.floor(f)),w=f-k;
 const N=unit([0,1,2].map(j=>e.frames[k*3+j]+(e.frames[(k+1)*3+j]-e.frames[k*3+j])*w));
 const B=[dir[1]*N[2]-dir[2]*N[1],dir[2]*N[0]-dir[0]*N[2],dir[0]*N[1]-dir[1]*N[0]],r=radiusAt(e,t)*fraction;
 for(let j=0;j<3;j++)out[j]=p[j]+(N[j]*Math.cos(angle)+B[j]*Math.sin(angle))*r;return out;
}
export const NEURAL_ROUTE_RESOLUTION=16384;
const route=[];
{
 const used=new Set(),stack=[{node:0,edge:null}],tour=[];
 while(stack.length){
  const top=stack[stack.length-1],edge=NEURAL_ADJACENCY[top.node].find(id=>NEURAL_EDGES[id].kind!=='gap'&&!used.has(id+':'+top.node));
  if(edge===undefined){const done=stack.pop();if(done.edge!==null)tour.push(done);}
  else{used.add(edge+':'+top.node);const e=NEURAL_EDGES[edge];stack.push({node:e.a===top.node?e.b:e.a,from:top.node,edge});}
 }
 let distance=0;
 for(const step of tour.reverse()){const e=NEURAL_EDGES[step.edge];route.push({...step,start:distance,length:e.length,forward:e.a===step.from});distance+=e.length;}
}
export const NEURAL_ROUTE_LENGTH=route.reduce((sum,e)=>sum+e.length,0);
export const NEURAL_ROUTE_STARTS=NEURAL_EDGES.map(e=>route.find(s=>s.edge===e.id&&s.forward)?.start||0);
export function neuralPathTextureData(){
 const width=(RES+1)*2,height=NEURAL_EDGES.length+Math.ceil((NEURAL_ROUTE_RESOLUTION+1)*3/width),data=new Float32Array(width*height*4);
 for(const e of NEURAL_EDGES)for(let k=0;k<=RES;k++){
  const o=(e.id*width+k)*4;data.set(e.table.subarray(k*3,k*3+3),o);data[o+3]=radiusAt(e,k/RES);
  data.set(e.frames.subarray(k*3,k*3+3),o+(RES+1)*4);
 }
 let cursor=0;const base=width*NEURAL_EDGES.length*4;
 for(let k=0;k<=NEURAL_ROUTE_RESOLUTION;k++){
  const distance=(k%NEURAL_ROUTE_RESOLUTION)/NEURAL_ROUTE_RESOLUTION*NEURAL_ROUTE_LENGTH;
  if(k===NEURAL_ROUTE_RESOLUTION)cursor=0;
  while(cursor<route.length-1&&route[cursor+1].start<=distance)cursor++;
  const step=route[cursor],e=NEURAL_EDGES[step.edge],progress=(distance-step.start)/step.length,t=step.forward?progress:1-progress,p=sampleNeuralEdge(e.id,t),frameIndex=Math.round(t*RES)*3;
  const fade=Math.min(1,t*e.length/.06,(1-t)*e.length/.06),radius=radiusAt(e,t)*fade;
  const o=base+k*12;data.set([...p,radius],o);data.set([...e.frames.subarray(frameIndex,frameIndex+3),e.id],o+4);data[o+8]=t;
 }
 return {data,width,height};
}

const fields=new Map();
export function createDatabaseField(count,detail=false){
 const key=count+':'+detail;if(fields.has(key))return fields.get(key);
 const positions=new Float32Array(count*3),meta=new Float32Array(count*4),tangents=new Float32Array(count*3);
 const p=[0,0,0];
 for(let i=0;i<count;i++){
  const seed=i+(detail?200003:0),u=neuralHash(seed,1),v=neuralHash(seed,2),w=neuralHash(seed,3),o=i*3,m=i*4;
  const body=neuralHash(seed,4)<.28;
  if(body){
   let id;
   // Most particles construct roots and pathways; body allocation favors the hero.
   if(neuralHash(seed,8)<.32)id=0;
   else if(neuralHash(seed,9)<.66)id=1+Math.floor(neuralHash(seed,10)*4);
   else if(neuralHash(seed,17)<.30)id=SYNAPSES[Math.floor(neuralHash(seed,18)*2)][neuralHash(seed,19)>.5?'aNode':'bNode'];
   else id=5+Math.floor(neuralHash(seed,10)*7);
   if(detail&&i>=24000)id=5+Math.floor(neuralHash(seed,10)*7);
   const n=NEURAL_NODES[id],az=u*TAU,cz=2*v-1;
   const membrane=w>.82,core=w<.07;
   const fill=core?.22:membrane?.88+.12*neuralHash(seed,11):Math.sqrt(neuralHash(seed,12))*.92;
   neuralBodyPoint(id,az,cz,fill,p);positions.set(p,o);tangents.set([az,cz,fill],o);
   meta.set([-id-1,fill,n.kind==='terminal'?4:core?3:membrane?1:2,neuralHash(seed,13)],m);
  }else{
   const e=detail&&i>=24000?distantBranches[Math.floor(u*distantBranches.length)]:chooseEdge(u),t=v,angle=Math.floor(w*24)/24*TAU;
   const fraction=neuralHash(seed,15)<.80?.91+.09*neuralHash(seed,14):Math.sqrt(neuralHash(seed,14));
   neuralBranchPoint(e.id,t,angle,fraction,p);positions.set(p,o);tangents.set([angle,fraction,0],o);
   meta.set([e.id,t,0,neuralHash(seed,13)],m);
  }
 }
 const result={positions,meta,tangents,count};fields.set(key,result);return result;
}
// Stable, cache-backed targets. Coordinated tissue deformation/circulation is
// evaluated in the existing GPU vertex path; no per-frame CPU regeneration.
export function buildDatabaseTarget(state,out){out.set(createDatabaseField(state.particleCount).positions);return out;}
export const createDatabaseTarget=n=>buildDatabaseTarget({particleCount:n},new Float32Array(n*3));
export function createDatabaseFilamentGeometry(){
 const positions=[],meta=[],tangents=[],p=[0,0,0];
 for(const e of NEURAL_EDGES){
  if(e.kind==='gap')continue; // Dynamic branching discharge owns the gap.
  const lanes=e.width>.02?16:e.width>.01?10:5;
  const segments=e.samplingSpan?Math.max(16,Math.ceil(128*(e.u1-e.u0)/e.samplingSpan)):128;
  for(let lane=0;lane<lanes;lane++)for(let k=0;k<segments;k++)for(let end=0;end<2;end++){
   const t=(k+end)/segments,u=phaseAt(e,t);neuralBranchPoint(e.id,t,lane/lanes*TAU+.28*Math.sin(u*TAU*2+lane*.7),.78+.17*Math.sin(u*Math.PI+lane*.4)**2,p);
   positions.push(...p);meta.push(e.id,t,6,lane/lanes);tangents.push(0,0,0);
  }
 }
 // Membrane meridians, cross fibers, and a smaller internal reticulum.
 for(let id=0;id<NEURAL_NODES.length;id++){
  const n=NEURAL_NODES[id];if(!n.radius)continue;
  const fibers=n.kind==='terminal'?12:id===0?36:id<7?22:14;
  for(let fiber=0;fiber<fibers;fiber++)for(let k=0;k<64;k++)for(let end=0;end<2;end++){
   const t=(k+end)/64,internal=fiber%4===0;
   const az=t*TAU*(fiber%2?1:2)+fiber*2.39996,cz=Math.cos(t*Math.PI*2+fiber*.7)*.94;
   const fill=internal?.35+.35*Math.sin(t*Math.PI)**2:.98;
   neuralBodyPoint(id,az,cz,fill,p);positions.push(...p);meta.push(-id-1,fill,7,neuralHash(fiber,id));tangents.push(az,cz,fill);
  }
 }
 return {positions:new Float32Array(positions),meta:new Float32Array(meta),tangents:new Float32Array(tangents),count:positions.length/3};
}
export function createSynapticMembranes(){
 const positions=[],meta=[],tangents=[],p=[0,0,0];
 for(const id of [0,1,2,3,4,5,6,...SYNAPSES.flatMap(g=>[g.aNode,g.bNode])])for(let ring=0;ring<12;ring++)for(let lane=0;lane<24;lane++){
  for(const [a,b]of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   const az=(lane+a)/24*TAU,cz=Math.cos((ring+b)/12*Math.PI),fill=.99;
   neuralBodyPoint(id,az,cz,fill,p);positions.push(...p);meta.push(-id-1,fill,NEURAL_NODES[id].kind==='terminal'?9:8,lane/24);tangents.push(az,cz,fill);
  }
 }
 return {positions:new Float32Array(positions),meta:new Float32Array(meta),tangents:new Float32Array(tangents),count:positions.length/3};
}

let backgroundField;
export function createDatabaseBackgroundField(){
 if(backgroundField)return backgroundField;
 const count=9000,positions=new Float32Array(count*3),meta=new Float32Array(count*4),tangents=new Float32Array(count*3),edges=NEURAL_EDGES.filter(e=>e.background&&!e.extreme&&e.kind!=='gap'),farEdges=NEURAL_EDGES.filter(e=>e.extreme),p=[0,0,0],gap=SYNAPSES[2];
 for(let i=0;i<count;i++){
  const u=neuralHash(i,61),v=neuralHash(i,62),w=neuralHash(i,63);
  if(i<6000&&i%10===0){const id=i%20===0?gap.aNode:gap.bNode,az=u*TAU,cz=v*2-1,fill=.4+.6*w;neuralBodyPoint(id,az,cz,fill,p);meta.set([-id-1,fill,4,w],i*4);tangents.set([az,cz,fill],i*3);}
  else{const pool=i<6000?edges:farEdges,edge=pool[Math.floor(u*pool.length)],angle=w*TAU,fraction=.60+.37*neuralHash(i,64);neuralBranchPoint(edge.id,v,angle,fraction,p);meta.set([edge.id,v,0,w],i*4);tangents.set([angle,fraction,0],i*3);}
  positions.set(p,i*3);
 }
 // First 4500 contain half of each layer, so Performance never loses the far field.
 for(const [array,stride]of [[positions,3],[meta,4],[tangents,3]]){const copy=array.slice();for(let i=0;i<count;i++){const j=i<4500?(i%3===2?6000+Math.floor(i/3):i-Math.floor((i+1)/3)):(i%3===2?7500+Math.floor((i-4500)/3):3000+(i-4500)-Math.floor((i-4499)/3));array.set(copy.subarray(j*stride,(j+1)*stride),i*stride);}}
 backgroundField={positions,meta,tangents,count};return backgroundField;
}
