import { sharedFoundationSpatial,etlViewTransform } from '../shaders.js';
import { foundationRotationMatrix } from '../spatial/foundationSpatial.js';
import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { createETLFilamentGeometry,ETL_WEAVE } from './etlWeave.js';
const vertex=`#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aStyle;
uniform float uTime,uAspect;
uniform vec2 uPointer;
out vec3 vStyle;
out float vDepth,vAxial;
${sharedFoundationSpatial}
${etlViewTransform}
void main(){
 float angle=uTime*6.28318530718/${ETL_WEAVE.axialPeriod.toFixed(1)},c=cos(angle),s=sin(angle);
 float breath=1.0+.009*sin(uTime*.17);
 vec2 yz=vec2(aPosition.y*c-aPosition.z*s,aPosition.y*s+aPosition.z*c)*breath;
 float ct=cos(.28),st=sin(.28);
 vec3 world=vec3(aPosition.x*ct-yz.x*st,aPosition.x*st+yz.x*ct,yz.y*1.14);
 vec3 spatial=linkedSpatialPosition(etlViewPosition(world));
 float z=linkedSpatialDepth(spatial.z),camera=max(.45,uSharedCameraDistance);
 float perspective=camera/max(.45,camera-z);
 vec2 clip=vec2(spatial.x/max(.001,uAspect),spatial.y)*perspective*linkedExtraPerspective(perspective)*linkedSpatialZoom();
 gl_Position=vec4(clip,-z/camera,1.0);
 vDepth=smoothstep(-.8,.75,world.z);vStyle=aStyle;vAxial=aPosition.x;
}`;
const fragment=`#version 300 es
precision highp float;
uniform vec3 uColor,uAccent;
uniform float uOpacity,uTime;
in vec3 vStyle;
in float vDepth,vAxial;
out vec4 outColor;
void main(){
 vec3 color=mix(uColor,uAccent,.10+smoothstep(.48,.85,vDepth)*.72);
 float glint=pow(.5+.5*sin(vAxial*3.0-uTime*.8),20.0)*.10;
 color=mix(color,vec3(.96,.97,1.0),glint);
 // A slow traveling crest follows the existing conduit, not a new clock.
 float conduit=step(2.5,vStyle.z)*(1.0-step(3.5,vStyle.z));
 float crest=pow(.5+.5*sin(vAxial*2.2-uTime*.65),8.0)*conduit;
 color=mix(color,vec3(.96,.97,1.0),crest*.18);
 outColor=vec4(color,vStyle.y*(1.0+crest*.24)*mix(.48,1.0,vDepth)*uOpacity);
}`;
/** One lightweight structural-line draw in the existing native GL context.
 * Static buffers, no independent simulation/subscription/RAF; all GL state restored. */
export function createETLFilaments(renderer){
 const gl=renderer.gl,program=renderer.createProgram(vertex,fragment),geometry=createETLFilamentGeometry();
 const previousVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),previousBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 const vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao);
 for(const [name,data]of [['aPosition',geometry.positions],['aStyle',geometry.styles]]){
  const buffer=gl.createBuffer();buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const location=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,3,gl.FLOAT,false,0,0);
 }
 gl.bindVertexArray(previousVAO);gl.bindBuffer(gl.ARRAY_BUFFER,previousBuffer);
 const uniforms=Object.fromEntries(['uETLSwivel','uTime','uAspect','uPointer','uColor','uAccent','uOpacity','uSpatialPosition','uSpatialScale','uSpatialRotation','uSharedCameraDistance','uSharedDepthRange','uSharedPerspectiveStrength'].map(n=>[n,gl.getUniformLocation(program,n)]));
 const rotation=new Float32Array(9);
 return {
  draw(system,visibility){
   const s=system.state,pose=system.getCurrentParticleSpatial(),palette=sampleScenePalette('etl').colors;
   const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),oldProgram=gl.getParameter(gl.CURRENT_PROGRAM);
   const blend=[gl.getParameter(gl.BLEND_SRC_RGB),gl.getParameter(gl.BLEND_DST_RGB),gl.getParameter(gl.BLEND_SRC_ALPHA),gl.getParameter(gl.BLEND_DST_ALPHA)];
   gl.useProgram(program);gl.bindVertexArray(vao);
   gl.uniform2fv(uniforms.uETLSwivel,system.etlSwivel?.value ?? [0,0]);
   gl.uniform1f(uniforms.uTime,s.time);gl.uniform1f(uniforms.uAspect,s.aspect);gl.uniform2f(uniforms.uPointer,s.pointer[0],s.pointer[1]);
   gl.uniform3fv(uniforms.uColor,palette.primary);gl.uniform3fv(uniforms.uAccent,palette.secondary);gl.uniform1f(uniforms.uOpacity,visibility*s.opacity/.7);
   gl.uniform3f(uniforms.uSpatialPosition,pose.positionX,pose.positionY,pose.positionZ);gl.uniform3f(uniforms.uSpatialScale,pose.scaleX,pose.scaleY,pose.scaleZ);
   gl.uniformMatrix3fv(uniforms.uSpatialRotation,false,foundationRotationMatrix(pose,rotation));
   gl.uniform1f(uniforms.uSharedCameraDistance,pose.cameraDistance);gl.uniform2f(uniforms.uSharedDepthRange,pose.minZ,pose.maxZ);gl.uniform1f(uniforms.uSharedPerspectiveStrength,pose.perspectiveStrength);
   try{gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.LINES,0,geometry.count);}
   finally{gl.blendFuncSeparate(...blend);gl.bindVertexArray(oldVAO);gl.useProgram(oldProgram);}
  },
  destroy(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(vao);gl.deleteProgram(program);},
 };
}
