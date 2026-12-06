import { CurtainLighting } from './applicationCurtainLight.js';
import { XMB_SPARKLE_PROFILE_GLSL } from '../xmb/sparkleProfile.js';
import { createXMBSurfaceGroup } from '../xmb/surfaceGroup.js';
import { applicationFibers,FiberDynamics,getApplicationVeilOpen,setApplicationVeilOpen } from './applicationVeil.js';
import { sharedFoundationSpatial,presentationViewTransform } from '../shaders.js';
import { foundationRotationMatrix } from '../spatial/foundationSpatial.js';
import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { presentationFibers } from './presentationStudies.js';
const vertex=`#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aStyle;
uniform float uTime,uAspect,uApplication,uOpen,uReduced,uTips,uSparkles;
uniform vec2 uPointer;
uniform highp sampler2D uFiberOffsets;
out vec3 vStyle;
out float vSparkle;
out vec2 vOptical;
out vec2 vCurtain;
out float vDepth,vAxial;
${sharedFoundationSpatial}
${presentationViewTransform}
void main(){
 vec3 p=aPosition;vSparkle=0.0;vOptical=vec2(0.0);vCurtain=vec2(0.0);
 if(uApplication>.5){
 float t=aStyle.z;
 int strand=uTips>.5?gl_VertexID-230400:gl_VertexID/128;
 float bank=floor(float(strand)/300.0);vCurtain=vec2(bank<4.0?bank:bank-2.0,float(strand%300)/299.0);
 vOptical=vec2(fract(sin(float(strand)*127.1+311.7)*43758.5453),fract(sin(floor(float(strand)/24.0)*51.7+19.0)*18739.73));
 float node=t*8.0;int lower=min(7,int(floor(node)));float blend=smoothstep(0.0,1.0,node-float(lower));
 vec3 displacement=mix(texelFetch(uFiberOffsets,ivec2(strand,lower),0).xyz,texelFetch(uFiberOffsets,ivec2(strand,lower+1),0).xyz,blend);
 p+=displacement;
 p.x+=sign(p.x+.1)*uOpen*(.8+1.1*t*t);
 p.z-=uOpen*.13*t;
 }
 if(uSparkles>.5){
  float seed=fract(sin(float(gl_VertexID)*12.9898+float(gl_InstanceID)*78.233)*43758.5453);
  float group=vCurtain.x;
  float groupSeed=fract(sin(group*91.73+17.0)*43758.5453);
  float phase=fract(uTime*(.12+groupSeed*.12+seed*.10)+seed*9.0+groupSeed*13.0);
  float twinkle=.5+.5*sin(uTime*(.16+groupSeed*.23+seed*.17)+seed*71.0+groupSeed*37.0);
  float pulse=uReduced>.5?.45:.22+.78*pow(twinkle,4.0);
  vec3 moving=texelFetch(uFiberOffsets,ivec2(gl_VertexID-230400,8),0).xyz;
  bool attached=gl_InstanceID==0;
  if(!attached)p-=moving*.8;
  float age=uReduced>.5?seed:phase;
  vec3 spread=vec3(sin(seed*91.0)*.13,-seed*.12,cos(seed*37.0)*.10);
  vec3 travel=vec3(sin(seed*17.0)*.08,-.10-seed*.13,cos(seed*23.0)*.07);
  p+=spread+(attached?travel*.12:travel*age);
  float fade=attached?1.0:smoothstep(0.0,.10,age)*(1.0-smoothstep(.82,1.0,age));
  float disturbed=min(.16,length(moving)*.5);
  vSparkle=seed<(.57+groupSeed*.22)?fade*(pulse*(.65+seed*.55)+disturbed):0.0;
 }
 vec3 world=presentationViewPosition(p);
 vec3 spatial=linkedSpatialPosition(world);
 float z=uApplication>.5?spatial.z:linkedSpatialDepth(spatial.z),camera=max(.45,uSharedCameraDistance);
 float perspective=camera/max(.45,camera-z);
 vec2 clip=vec2(spatial.x/max(.001,uAspect),spatial.y)*perspective*linkedExtraPerspective(perspective)*linkedSpatialZoom();
 gl_Position=vec4(clip,uApplication>.5?clamp(-z/camera,-.98,.98):-z/camera,1.0);gl_PointSize=(1.7+aStyle.x*2.8)*clamp(perspective,.5,1.4);
 if(uSparkles>.5)gl_PointSize=(1.8+vSparkle*1.4)*clamp(perspective,.6,1.3);
 vDepth=smoothstep(-.8,.75,world.z);vStyle=aStyle;vAxial=aPosition.x;
}`;
const fragment=`#version 300 es
precision highp float;
uniform vec3 uColor,uAccent,uHighlight,uDeep;
uniform vec2 uWashFrom[4],uWashTo[4];
uniform vec4 uWashMotion[4];
uniform float uOpacity,uTime,uTips,uApplication,uSparkles,uReduced;
in vec3 vStyle;
in float vSparkle;
in vec2 vOptical;
in vec2 vCurtain;
in float vDepth,vAxial;
out vec4 outColor;
${XMB_SPARKLE_PROFILE_GLSL}
vec3 paletteColor(float index){return index<.5?uColor:index<1.5?uAccent:uHighlight;}
vec3 curtainState(vec2 pair,float across){return mix(paletteColor(pair.x),paletteColor(pair.y),smoothstep(.08,.92,across));}
void main(){
 vec3 color=mix(uColor,uAccent,vStyle.y*.65+.15);
 float alpha=vStyle.x*mix(.5,1.0,vDepth)*uOpacity;
 if(uApplication>.5){
  float clock=uReduced>.5?0.0:uTime;
  int group=int(vCurtain.x+.5);vec4 event=uWashMotion[group];
  float progress=clamp((clock-event.x)/max(1.0,event.y),0.0,1.0);
  float across=event.z>0.0?vCurtain.y:1.0-vCurtain.y;
  float wash=event.w>.5?smoothstep(across-.10,across+.10,progress*1.2-.10):1.0;
  color=mix(curtainState(uWashFrom[group],vCurtain.y),curtainState(uWashTo[group],vCurtain.y),wash);
  float strand=vOptical.x;
  color=mix(color,uDeep,.035*(1.0-strand));
  float shimmer=uReduced>.5?0.0:.025*pow(.5+.5*sin(clock*.18-vStyle.z*4.0+vOptical.x*31.0),6.0);
  alpha*=.90+.12*strand+shimmer;
 }

 if(uTips>.5){float r=length(gl_PointCoord-.5)*2.0;alpha*=1.0-smoothstep(.08,1.0,r);alpha*=uApplication>.5?(uReduced>.5?1.0:.96+.04*sin(uTime*(.10+vOptical.x*.035)+vOptical.x*71.0)):.93+.07*sin(uTime*.8+vAxial*91.0);color=mix(color,vec3(1.0),.65*(1.0-r));}
 if(uSparkles>.5){float a=xmbSparkleProfile(gl_PointCoord)*uOpacity*vSparkle;outColor=vec4(mix(color,vec3(1.0),.65)*a,a);return;}
 outColor=vec4(color,alpha);
}`;
/** One lightweight structural-line draw in the existing native GL context.
 * Static buffers, no independent simulation/subscription/RAF; all GL state restored. */
export function createPresentationFilaments(renderer,id,mode){
 const gl=renderer.gl,program=renderer.createProgram(vertex,fragment),geometry=id==='application'?applicationFibers():presentationFibers(mode);
 const previousVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),previousBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 const vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao);
 for(const [name,data]of [['aPosition',geometry.positions],['aStyle',geometry.styles]]){
  const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const location=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,3,gl.FLOAT,false,0,0);
 }
 gl.bindVertexArray(previousVAO);gl.bindBuffer(gl.ARRAY_BUFFER,previousBuffer);
 const uniforms=Object.fromEntries(['uWashFrom[0]','uWashTo[0]','uWashMotion[0]','uHighlight','uDeep','uSparkles','uFiberOffsets','uApplication','uOpen','uReduced','uTips','uETLSwivel','uTime','uAspect','uPointer','uColor','uAccent','uOpacity','uSpatialPosition','uSpatialScale','uSpatialRotation','uSharedCameraDistance','uSharedDepthRange','uSharedPerspectiveStrength'].map(n=>[n,gl.getUniformLocation(program,n)]));
 const dynamics=id==='application'?new FiberDynamics(geometry):null;
 const lighting=dynamics?new CurtainLighting():null;
 const texture=dynamics?gl.createTexture():null;
 if(texture){const old=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1800,9,0,gl.RGBA,gl.FLOAT,dynamics.offsets);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.bindTexture(gl.TEXTURE_2D,old);}
 const ribbons=id==='application'?createXMBSurfaceGroup(gl,gl.canvas,{id:'application',surfaces:[{geometry:'classic',transform:{positionX:0,positionY:-.65,positionZ:-1.4,rotationX:15,rotationY:-12,rotationZ:-8,scaleX:1.5,scaleY:.35,scaleZ:.5},options:{}}]}):null;
let lastInput=-Infinity,inside=false;
 const move=event=>{if(event.pointerType==='touch'&&event.buttons===0)return;inside=true;lastInput=performance.now();};
 const leave=()=>{inside=false;};
 if(dynamics){window.addEventListener('pointermove',move,{passive:true});window.addEventListener('pointerdown',move,{passive:true});document.documentElement.addEventListener('pointerleave',leave);window.addEventListener('blur',leave);window.addEventListener('pointerup',leave,{passive:true});}
 const rotation=new Float32Array(9);let opened=0,lastTime=null;const pointer=[3,3];
 return {
  draw(system,visibility){
   const s=system.state,pose=s.renderedSpatial||system.getCurrentParticleSpatial(),palette=sampleScenePalette(id).colors;
   if(ribbons)ribbons.render(s.time*.35,{},null,s.time,{reducedMotion:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,visibility:visibility*(1-opened)*.13});
   const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),oldProgram=gl.getParameter(gl.CURRENT_PROGRAM);
   const blend=[gl.getParameter(gl.BLEND_SRC_RGB),gl.getParameter(gl.BLEND_DST_RGB),gl.getParameter(gl.BLEND_SRC_ALPHA),gl.getParameter(gl.BLEND_DST_ALPHA)];
   gl.useProgram(program);gl.bindVertexArray(vao);
   const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
   const dt=lastTime===null?0:Math.max(0,Math.min(.05,s.time-lastTime));lastTime=s.time;
   const ease=reduced?1:1-Math.exp(-dt*4);
   opened+=(Number(getApplicationVeilOpen())-opened)*ease;
   pointer[0]+=(s.pointer[0]-pointer[0])*ease;pointer[1]+=(s.pointer[1]-pointer[1])*ease;
   const oldActive=gl.getParameter(gl.ACTIVE_TEXTURE);gl.activeTexture(gl.TEXTURE7);const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);
   if(dynamics){foundationRotationMatrix(pose,rotation);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1800,9,gl.RGBA,gl.FLOAT,dynamics.update(s.time,s.pointer,s.aspect,reduced,inside&&performance.now()-lastInput<1800,pose,rotation));}
   gl.uniform1i(uniforms.uFiberOffsets,7);
   if(lighting){lighting.update(s.time,reduced);gl.uniform2fv(uniforms['uWashFrom[0]'],lighting.from);gl.uniform2fv(uniforms['uWashTo[0]'],lighting.to);gl.uniform4fv(uniforms['uWashMotion[0]'],lighting.motion);}
   gl.uniform1f(uniforms.uApplication,id==='application'?1:0);gl.uniform1f(uniforms.uOpen,opened);gl.uniform1f(uniforms.uReduced,reduced?1:0);gl.uniform1f(uniforms.uTips,0);gl.uniform1f(uniforms.uSparkles,0);
   
   gl.uniform1f(uniforms.uTime,s.time);gl.uniform1f(uniforms.uAspect,s.aspect);gl.uniform2f(uniforms.uPointer,pointer[0],pointer[1]);
   gl.uniform3fv(uniforms.uHighlight,palette.highlight);gl.uniform3fv(uniforms.uDeep,palette.deep);gl.uniform3fv(uniforms.uColor,palette.primary);gl.uniform3fv(uniforms.uAccent,palette.secondary);gl.uniform1f(uniforms.uOpacity,visibility*s.opacity/.7);
   gl.uniform3f(uniforms.uSpatialPosition,pose.positionX,pose.positionY,pose.positionZ);gl.uniform3f(uniforms.uSpatialScale,pose.scaleX,pose.scaleY,pose.scaleZ);
   gl.uniformMatrix3fv(uniforms.uSpatialRotation,false,foundationRotationMatrix(pose,rotation));
   gl.uniform1f(uniforms.uSharedCameraDistance,pose.cameraDistance);gl.uniform2f(uniforms.uSharedDepthRange,pose.minZ,pose.maxZ);gl.uniform1f(uniforms.uSharedPerspectiveStrength,pose.perspectiveStrength);
   try{gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.LINES,0,geometry.count);if(geometry.tips){gl.uniform1f(uniforms.uTips,1);gl.drawArrays(gl.POINTS,geometry.count,geometry.tips);gl.uniform1f(uniforms.uSparkles,1);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArraysInstanced(gl.POINTS,geometry.count,geometry.tips,4);}}
   finally{gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.activeTexture(oldActive);gl.blendFuncSeparate(...blend);gl.bindVertexArray(oldVAO);gl.useProgram(oldProgram);}
  },
  destroy(){if(dynamics){window.removeEventListener('pointermove',move);window.removeEventListener('pointerdown',move);document.documentElement.removeEventListener('pointerleave',leave);window.removeEventListener('blur',leave);window.removeEventListener('pointerup',leave);}ribbons?.destroy();if(texture)gl.deleteTexture(texture);if(id==='application')setApplicationVeilOpen(false);buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(vao);gl.deleteProgram(program);},
 };
}
