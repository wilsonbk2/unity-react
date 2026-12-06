import { sharedFoundationSpatial,databaseViewTransform } from '../shaders.js';
import { foundationRotationMatrix } from '../spatial/foundationSpatial.js';
import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { getPresentation } from '../../presentation/preferences.js';
import { NEURAL_NODES,NEURAL_EDGES,SYNAPSES,sampleNeuralEdge,neuralHash,neuralTerminalTip } from './databaseNetwork.js';
const vertex=`#version 300 es
precision highp float;
in vec3 aPosition,aEnergy,aNext;
in float aSide;
uniform vec2 uViewport;
uniform float uLines;
out float vAcross;
uniform float uTime,uAspect,uPixelRatio;
uniform vec2 uPointer;
out vec3 vEnergy;
${sharedFoundationSpatial}
${databaseViewTransform}
vec3 projectEnergy(vec3 position){
 vec3 spatial=linkedSpatialPosition(databaseViewPosition(position));
 float z=spatial.z,camera=max(.45,uSharedCameraDistance),perspective=camera/max(.45,camera-z);
 vec2 clip=vec2(spatial.x/max(.001,uAspect),spatial.y)*perspective*linkedExtraPerspective(perspective)*linkedSpatialZoom();
 return vec3(clip,databaseClipDepth(z,camera));
}
void main(){
 vec3 projected=projectEnergy(aPosition);gl_Position=vec4(projected,1.0);
 float z=linkedSpatialPosition(databaseViewPosition(aPosition)).z,camera=max(.45,uSharedCameraDistance),perspective=camera/max(.45,camera-z);
 if(uLines>1.5){
  vec2 delta=(projectEnergy(aNext).xy-projected.xy)*uViewport;
  vec2 normal=vec2(-delta.y,delta.x)/max(.00001,length(delta));
  gl_Position.xy+=normal*sign(aSide)*aEnergy.x*uPixelRatio*clamp(perspective,.32,1.3)/uViewport;
 }
 gl_PointSize=aEnergy.x*uPixelRatio*clamp(perspective,.32,1.5);vEnergy=aEnergy;vAcross=abs(aSide)>1.5?-sign(aSide):aSide;
}`;
const fragment=`#version 300 es
precision highp float;
uniform vec3 uColor,uAccent,uHaloColor;
uniform float uOpacity,uLines;
in vec3 vEnergy;
in float vAcross;
out vec4 outColor;
void main(){
 float shape=1.0;
 if(uLines>1.5){float r=abs(vAcross);shape=vEnergy.z<0.0?exp(-r*r*4.8)*(1.0-smoothstep(.72,1.0,r)):1.0-smoothstep(.40,1.0,r);}
 if(uLines<.5){float r=length(gl_PointCoord-vec2(.5))*2.0;float halo=(exp(-r*r*5.5)*.55+exp(-r*r*30.0)*.45)*(1.0-smoothstep(.7,1.0,r));float core=1.0-smoothstep(.10,.58,r);shape=mix(halo,halo*.2+core*.8,smoothstep(.65,.9,vEnergy.z));}
 vec3 color=vEnergy.z<0.0?uHaloColor:mix(mix(uColor,uAccent,.45),vec3(.97,.98,1.0),vEnergy.z);
 outColor=vec4(color*(1.0+vEnergy.y*.24),min(1.0,shape*vEnergy.y*uOpacity));
}`;
const MAX=4096;
/** Tiny shared-clock dynamic batch for real graph embers and arrival-gated arcs. */
export function createNeuralEnergy(renderer){
 const gl=renderer.gl,program=renderer.createProgram(vertex,fragment);
 const arrays={points:new Float32Array(MAX*6),ribbons:new Float32Array(MAX*2*10)},buffers={},vaos={};
 const savedVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),savedBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 for(const kind of ['points','ribbons']){
  vaos[kind]=gl.createVertexArray();gl.bindVertexArray(vaos[kind]);buffers[kind]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffers[kind]);gl.bufferData(gl.ARRAY_BUFFER,arrays[kind].byteLength,gl.DYNAMIC_DRAW);
  const stride=kind==='points'?24:40;
  for(const [name,offset,size]of kind==='points'?[['aPosition',0,3],['aEnergy',12,3]]:[['aPosition',0,3],['aNext',12,3],['aEnergy',24,3],['aSide',36,1]]){
   const loc=gl.getAttribLocation(program,name);if(loc>=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,offset);}
  }
 }
 gl.bindVertexArray(savedVAO);gl.bindBuffer(gl.ARRAY_BUFFER,savedBuffer);
 const names=['uViewport','uDatabaseOrbit','uTime','uAspect','uPointer','uPixelRatio','uColor','uAccent','uHaloColor','uOpacity','uLines','uSpatialPosition','uSpatialScale','uSpatialRotation','uSharedCameraDistance','uSharedDepthRange','uSharedPerspectiveStrength'];
 const U=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)])),rotation=new Float32Array(9),scratch=[0,0,0],bolt=Array.from({length:33},()=>[0,0,0]);
 let pointCount=0,ribbonCount=0;
 function put(kind,p,size,light,white){if(pointCount>=MAX)return;const at=pointCount++*6,data=arrays.points;data[at]=p[0];data[at+1]=p[1];data[at+2]=p[2];data[at+3]=size;data[at+4]=light;data[at+5]=white;}
 function ribbonVertex(p,q,side,width,light,white){if(ribbonCount>=MAX*2)return;const at=ribbonCount++*10,d=arrays.ribbons;d[at]=p[0];d[at+1]=p[1];d[at+2]=p[2];d[at+3]=q[0];d[at+4]=q[1];d[at+5]=q[2];d[at+6]=width;d[at+7]=light;d[at+8]=white;d[at+9]=side;}
 function segment(a,b,width,light,white=.95){
  // Camera-facing cross sections give each channel an actual raster width.
  // Reverse endpoint direction also reverses its side, keeping the strip untwisted.
  ribbonVertex(a,b,-1,width,light,white);ribbonVertex(a,b,1,width,light,white);ribbonVertex(b,a,-2,width,light,white);
  ribbonVertex(a,b,-1,width,light,white);ribbonVertex(b,a,-2,width,light,white);ribbonVertex(b,a,2,width,light,white);
 }
 function arc(A,B,seed,energy,channel,scale=1){
  const dx=B.map((v,j)=>v-A[j]),length=Math.hypot(...dx),direction=dx.map(v=>v/length),N=[-direction[1],direction[0],0],norm=Math.hypot(...N)||1;for(let j=0;j<3;j++)N[j]/=norm;
  const V=[direction[1]*N[2]-direction[2]*N[1],direction[2]*N[0]-direction[0]*N[2],direction[0]*N[1]-direction[1]*N[0]];
  for(let j=0;j<3;j++){bolt[0][j]=A[j];bolt[32][j]=B[j];}
  for(let step=32;step>=2;step/=2)for(let i=0;i<32;i+=step){const mid=i+step/2,amp=length*.18*Math.pow(step/32,.82),n=(neuralHash(seed+mid,step)-.5)*2,v=(neuralHash(seed+mid,step+1)-.5)*2;
   for(let j=0;j<3;j++)bolt[mid][j]=(bolt[i][j]+bolt[i+step][j])*.5+(N[j]*n+V[j]*v)*amp;
  }
  for(let i=1;i<32;i++){
   const t=i/32,wave=Math.sin(t*Math.PI*(channel===0?2.15:2.75)+channel*.65)*Math.sin(t*Math.PI)*length*.18*(channel===0?1:-1);
   for(let j=0;j<3;j++)bolt[i][j]+=N[j]*wave+V[j]*Math.sin(t*Math.PI)*length*.07*(channel===0?1:-1);
  }
  for(let i=0;i<32;i++){
   const width=scale*(2.7+.9*neuralHash(seed+i,32)),light=energy*(.78+.22*neuralHash(seed+i,45));
   segment(bolt[i],bolt[i+1],width*4.3,light*.52,-1);
   segment(bolt[i],bolt[i+1],width,light,.97);
   if(i%4===0)put('points',bolt[i],width*4.5,light*.12,-1);
  }
  const branches=getPresentation().resolvedQuality==='ultra'?6:4;
  for(let k=0;k<branches;k++){
   const at=5+Math.floor(neuralHash(seed,k+4)*23),origin=bolt[at],side=neuralHash(seed,k+9)>.5?1:-1;
   const end=origin.map((x,j)=>x+(N[j]*side+V[j]*(neuralHash(seed,k+13)-.5))*length*(.18+neuralHash(seed,k+7)*.22));
   let previous=origin;
   for(let s=1;s<=5;s++){const t=s/5,p=end.map((x,j)=>origin[j]+(x-origin[j])*t+N[j]*(neuralHash(seed+s,k)-.5)*length*.05*Math.sin(t*Math.PI));segment(previous,p,1.25*scale,energy*.60*(1-t*.7),.10);if(s<4)segment(previous,p,5*scale,energy*.15*(1-t),-1);previous=p;}
  }
 }
 return {
  get counts(){return {points:pointCount,ribbonVertices:ribbonCount};},
  draw(system,visibility){
   const s=system.state,signals=system.neuralSignals,time=s.time;if(!signals||time===0)return;
   pointCount=ribbonCount=0;
   for(const flight of signals.flights){
    const edge=NEURAL_EDGES[flight.edge];if(edge.kind==='gap')continue;
    const progress=Math.max(0,Math.min(1,(time-flight.start)/(flight.end-flight.start))),forward=edge.a===flight.from,t=forward?progress:1-progress;
    const direction=forward?1:-1,tail=[0,0,0],previous=[0,0,0];
    sampleNeuralEdge(edge.id,t,previous);
    for(let k=1;k<=10;k++){
     const at=t-direction*k*.015/Math.max(.1,edge.length);if(at<0||at>1)break;sampleNeuralEdge(edge.id,at,tail);
     const light=flight.energy*Math.exp(-k*.23);segment(previous,tail,7.5-k*.45,light*.34,-1);segment(previous,tail,2.1-k*.12,light*.80,.65);previous[0]=tail[0];previous[1]=tail[1];previous[2]=tail[2];
    }
    sampleNeuralEdge(edge.id,t,scratch);put('points',scratch,25,flight.energy*.55,-1);put('points',scratch,12,flight.energy*.65,.35);put('points',scratch,6.5,flight.energy*1.15,.97);
   }
   for(let id=0;id<NEURAL_NODES.length;id++)if(signals.nodes[id]>.08&&NEURAL_NODES[id].radius){const n=NEURAL_NODES[id],value=signals.nodes[id];put('points',n.p,n.kind==='terminal'?18:28,value*.16,.25);put('points',n.p,4.5,value*.65,.85);}
   for(let index=0;index<signals.gaps.length;index++){
    const event=signals.gaps[index];if(!event||time<event.dischargeStart||time>event.afterEnd)continue;
    const gap=SYNAPSES[index],scale=gap.distant?.62:1;
    const A=neuralTerminalTip(gap.aNode),B=neuralTerminalTip(gap.bNode);
    if(time<=event.dischargeEnd){
     const epoch=Math.floor((time-event.dischargeStart)*22),flicker=.72+.28*neuralHash(event.seed,epoch+17),energy=event.energy*flicker*(gap.distant?.64:1);
     arc(A,B,event.seed+epoch*101,energy,0,scale);arc(A,B,event.seed+epoch*101+47,energy*.72,1,scale);
     put('points',A,22*scale,energy*.32,-1);put('points',B,22*scale,energy*.32,-1);
    }else{
     const age=time-event.dischargeEnd,fade=Math.exp(-age*5);
     put('points',A,15*scale,fade*event.energy*.25*scale,-1);put('points',B,15*scale,fade*event.energy*.25*scale,-1);
    }
   }
   if(pointCount+ribbonCount===0)return;
   const pose=s.renderedSpatial||system.getCurrentParticleSpatial(),palette=sampleScenePalette('database').colors;
   const previousVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),previousBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING),previousProgram=gl.getParameter(gl.CURRENT_PROGRAM),blend=[gl.getParameter(gl.BLEND_SRC_RGB),gl.getParameter(gl.BLEND_DST_RGB),gl.getParameter(gl.BLEND_SRC_ALPHA),gl.getParameter(gl.BLEND_DST_ALPHA)];
   gl.useProgram(program);gl.uniform2f(U.uViewport,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.uniform2fv(U.uDatabaseOrbit,system.databaseOrbit.value);gl.uniform1f(U.uTime,time);gl.uniform1f(U.uAspect,s.aspect);gl.uniform2fv(U.uPointer,s.pointer);gl.uniform1f(U.uPixelRatio,s.pixelRatio);
   gl.uniform3f(U.uHaloColor,.20*.72+palette.secondary[0]*.23+palette.highlight[0]*.05,.35*.72+palette.secondary[1]*.23+palette.highlight[1]*.05,1.0*.72+palette.secondary[2]*.23+palette.highlight[2]*.05);gl.uniform3fv(U.uColor,palette.primary);gl.uniform3fv(U.uAccent,palette.secondary);gl.uniform1f(U.uOpacity,visibility*s.opacity);
   gl.uniform3f(U.uSpatialPosition,pose.positionX,pose.positionY,pose.positionZ);gl.uniform3f(U.uSpatialScale,pose.scaleX,pose.scaleY,pose.scaleZ);gl.uniformMatrix3fv(U.uSpatialRotation,false,foundationRotationMatrix(pose,rotation));gl.uniform1f(U.uSharedCameraDistance,pose.cameraDistance);gl.uniform2f(U.uSharedDepthRange,pose.minZ,pose.maxZ);gl.uniform1f(U.uSharedPerspectiveStrength,pose.perspectiveStrength);
   try{gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const [kind,count,mode,stride]of [['ribbons',ribbonCount,gl.TRIANGLES,10],['points',pointCount,gl.POINTS,6]])if(count){gl.bindVertexArray(vaos[kind]);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[kind]);gl.bufferSubData(gl.ARRAY_BUFFER,0,arrays[kind].subarray(0,count*stride));gl.uniform1f(U.uLines,kind==='ribbons'?2:0);gl.drawArrays(mode,0,count);}
   }finally{gl.blendFuncSeparate(...blend);gl.bindVertexArray(previousVAO);gl.bindBuffer(gl.ARRAY_BUFFER,previousBuffer);gl.useProgram(previousProgram);}
  },
  destroy(){Object.values(buffers).forEach(b=>gl.deleteBuffer(b));Object.values(vaos).forEach(v=>gl.deleteVertexArray(v));gl.deleteProgram(program);},
 };
}
