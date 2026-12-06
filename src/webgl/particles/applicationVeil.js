/** Application-only grouped installation. Persistent IDs; no independent RAF. */
let open=false;
export function setApplicationVeilOpen(value){open=Boolean(value);}
export function getApplicationVeilOpen(){return open;}
export const FIBER_COUNT=1800, FIBER_SEGMENTS=64;
const hash=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
export function applicationFibers(){
 const positions=[],styles=[],tips=new Float32Array(FIBER_COUNT*3),groups=new Uint8Array(FIBER_COUNT);
 // World-space ceiling banks, viewed from below with a 33-degree upward sightline.
 const banks=[[-1.22,.88,.48,3.7,4.7],[1.18,1.02,.05,3.9,4.7],[-.48,.70,-.85,4.1,3.7],[.50,.82,-1.35,4.5,4.0],[-1.25,.72,-2.05,5.3,4.3],[1.35,.82,-2.65,6.1,4.8]];
 const point=(i,t)=>{const g=Math.floor(i/300),u=(i%300)/299,b=banks[g],r=hash(i),fold=Math.sin(u*4.8+g*.9);
 const x=b[0]+(u-.5)*b[1]+.045*fold*t*t;
 const length=b[4]+.23*Math.sin(u*4.5+g)+.12*(r-.5);
 const y=b[3]-length*t,z=b[2]+.18*fold+.06*t*t;
 return [x,y*.839+z*.545,-y*.545+z*.839];};
 for(let i=0;i<FIBER_COUNT;i++){
  groups[i]=Math.floor(i/300);
  for(let j=0;j<FIBER_SEGMENTS;j++)for(let e=0;e<2;e++){
   const t=(j+e)/FIBER_SEGMENTS;positions.push(...point(i,t));styles.push(.18+.22*hash(i+19),groups[i]/6,t);
  }
  tips.set(point(i,1),i*3);
 }
 const count=positions.length/3;
 for(let i=0;i<FIBER_COUNT;i++){positions.push(...tips.subarray(i*3,i*3+3));styles.push(.65+hash(i+77)*.6,groups[i]/6,1);}
 return {positions:new Float32Array(positions),styles:new Float32Array(styles),count,tips:FIBER_COUNT,endpoints:tips,groups};
}
export const FIBER_NODES=9;
/** Nine persistent masses per strand: pinned anchor, local contact, damped swing.
 * The shader only interpolates simulated nodes; it does not generate interaction. */
export class FiberDynamics {
 constructor(geometry){
  this.geometry=geometry;const size=FIBER_COUNT*FIBER_NODES*4;
  this.offsets=new Float32Array(size);this.velocity=new Float32Array(size);this.forces=new Float32Array(size);this.previous=new Float32Array(size);this.rest=new Float32Array(size);
  // This room-air force has its own clock/phases, unrelated to native particle
  // gusts. It is integrated through the existing masses, springs and damping.
  this.bankAir=Array.from({length:6},()=>new Float32Array(2));
  this.last=null;this.pointer=[9,9];this.wasActive=false;this.seeds=Float32Array.from({length:FIBER_COUNT},(_,i)=>hash(i));
  for(let n=0;n<FIBER_NODES;n++)for(let i=0;i<FIBER_COUNT;i++){
   const source=(i*128+Math.min(127,n*16))*3,o=(n*FIBER_COUNT+i)*4;
   for(let a=0;a<3;a++)this.rest[o+a]=geometry.positions[source+a];
  }
 }
 update(time,pointer,aspect,reduced,interactive=true,pose=null,matrix=null){
  const elapsed=this.last===null?0:Math.min(.05,Math.max(0,time-this.last));this.last=time;
  // Re-entry cannot launch an impulse from the last off-canvas position.
  const moveX=this.wasActive&&interactive?pointer[0]-this.pointer[0]:0,moveY=this.wasActive&&interactive?pointer[1]-this.pointer[1]:0;
  this.pointer[0]=pointer[0];this.pointer[1]=pointer[1];this.wasActive=interactive;
  if(reduced){this.offsets.fill(0);this.velocity.fill(0);return this.offsets;}
  const vx=Math.max(-3,Math.min(3,moveX/Math.max(.008,elapsed))),vy=Math.max(-3,Math.min(3,moveY/Math.max(.008,elapsed)));
  const camera=pose?.cameraDistance||3.15,zoom=pose?2.65/Math.max(.45,camera):1,fit=pose?Math.min(1,aspect/1.45):1;
  this.forces.fill(0);
  for(let n=1;n<FIBER_NODES;n++)for(let i=0;i<FIBER_COUNT;i++){
   const o=(n*FIBER_COUNT+i)*4;let x=this.rest[o]+this.offsets[o],y=this.rest[o+1]+this.offsets[o+1],z=this.rest[o+2]+this.offsets[o+2];
   if(pose&&matrix){const sx=x*fit*pose.scaleX,sy=y*fit*pose.scaleY,sz=z*fit*pose.scaleZ;
    x=matrix[0]*sx+matrix[3]*sy+matrix[6]*sz+pose.positionX;y=matrix[1]*sx+matrix[4]*sy+matrix[7]*sz+pose.positionY;z=matrix[2]*sx+matrix[5]*sy+matrix[8]*sz+pose.positionZ;}
   const perspective=camera/Math.max(.45,camera-z),extra=1+(perspective-1)*(pose?.perspectiveStrength||0),projection=perspective*extra*zoom;
   const dx=x*projection/aspect-pointer[0],dy=y*projection-pointer[1];
   const sweep=Math.max(0,Math.min(1,-(dx*moveX+dy*moveY)/Math.max(.000001,moveX*moveX+moveY*moveY)));
   const distance=(dx+sweep*moveX)**2+(dy+sweep*moveY)**2;
   const contact=interactive?Math.exp(-distance/.0025):0;
   // Smaller collider than before; contact is concentrated on the touched mass.
   const fx=vx*aspect/Math.max(.4,projection)*contact*9,fy=vy/Math.max(.4,projection)*contact*4,fz=Math.hypot(vx,vy)*contact*.65;
   if(pose&&matrix){for(let a=0;a<3;a++)this.forces[o+a]=(matrix[a*3]*fx+matrix[a*3+1]*fy+matrix[a*3+2]*fz)/Math.max(.1,fit*(a===0?pose.scaleX:a===1?pose.scaleY:pose.scaleZ));}
   else {this.forces[o]=fx;this.forces[o+1]=fy;this.forces[o+2]=fz;}
  }
  for(let g=0;g<this.bankAir.length;g++){
   const phase=1.9+g*2.731,frequency=.119+hash(g+401)*.066;
   const breath=Math.pow(.5+.5*Math.sin(time*(.047+g*.0023)+phase*1.7),6);
   this.bankAir[g][0]=(.12+hash(g+509)*.05)*Math.sin(time*frequency+phase)+.07*breath*Math.sin(time*.083+phase*.8);
   this.bankAir[g][1]=.035*Math.sin(time*(frequency*.73)+phase*1.31)+.025*breath*Math.cos(time*.061+phase);
  }
  const steps=Math.max(1,Math.ceil(elapsed/.008)),dt=elapsed/steps;
  for(let step=0;step<steps;step++){
   this.previous.set(this.offsets);
   for(let n=1;n<FIBER_NODES;n++)for(let i=0;i<FIBER_COUNT;i++){
    const o=(n*FIBER_COUNT+i)*4,r=this.seeds[i],g=this.geometry.groups[i],t=n/8;
    for(let a=0;a<3;a++){
     const parent=this.previous[o-FIBER_COUNT*4+a],child=n<8?this.previous[o+FIBER_COUNT*4+a]:this.previous[o+a];
     let neighbor=0,count=0;for(let j=i-1;j<=i+1;j+=2)if(j>=0&&j<FIBER_COUNT&&this.geometry.groups[j]===g){neighbor+=this.previous[(n*FIBER_COUNT+j)*4+a];count++;}
     const individual=a===0?.009*Math.sin(time*(.27+r*.12)+r*31):a===2?.005*Math.sin(time*.23+r*19):0;
     // Pinned anchor stays zero; slow bank air increases nonlinearly down each
     // strand while local contact, neighbour coupling and inertia stay additive.
     const air=a===0?this.bankAir[g][0]:a===2?this.bankAir[g][1]:0;
     const ambient=individual+air*(.82+r*.36)*t;
     const spring=(ambient*t-this.previous[o+a])*(3.0+r*2.0);
     const bend=(parent+child-2*this.previous[o+a])*(18+r*9);
     const coupled=count?(neighbor/count-this.previous[o+a])*.75:0;
     const acceleration=this.forces[o+a]+spring+bend+coupled-this.velocity[o+a]*(1.25+r*.65);
     this.velocity[o+a]+=acceleration*dt;
     this.offsets[o+a]+=this.velocity[o+a]*dt;
    }
    // Bound local stretch while retaining momentum and curved shape.
    const parent=o-FIBER_COUNT*4;let len2=0,rest2=0;
    for(let a=0;a<3;a++){const d=this.rest[o+a]+this.offsets[o+a]-this.rest[parent+a]-this.offsets[parent+a];len2+=d*d;const q=this.rest[o+a]-this.rest[parent+a];rest2+=q*q;}
    const limit=Math.sqrt(rest2)*1.025,length=Math.sqrt(len2);
    if(length>limit)for(let a=0;a<3;a++)this.offsets[o+a]=this.rest[parent+a]+this.offsets[parent+a]+(this.rest[o+a]+this.offsets[o+a]-this.rest[parent+a]-this.offsets[parent+a])*limit/length-this.rest[o+a];
   }
  }
  return this.offsets;
 }
}
