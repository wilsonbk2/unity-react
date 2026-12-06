import { sharedFoundationSpatial,databaseViewTransform } from '../shaders.js';
import { foundationRotationMatrix } from '../spatial/foundationSpatial.js';
import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { getPresentation } from '../../presentation/preferences.js';
import { createDatabaseField,createDatabaseFilamentGeometry,createSynapticMembranes,createDatabaseBackgroundField } from './databaseNetwork.js';
import { neuralUniforms,neuralMotion,neuralRaster } from './databaseShaders.js';
export const DATABASE_DETAIL={performance:24000,ultra:56000};
const vertex=`#version 300 es
precision highp float;
in vec3 aPosition,aTangent;
in vec4 aNeuralData;
uniform float uTime,uAspect,uPixelRatio,uPointSize,uDetailMix,uBaseDetail;
uniform vec2 uPointer;
out vec4 vData;
out float vDepth,vSignal,vQuality;
${sharedFoundationSpatial}
${databaseViewTransform}
${neuralUniforms}
${neuralMotion}
void main(){
 vec3 world=databaseViewPosition(neuralFlowPosition(aPosition,aTangent,aNeuralData));
 vec3 spatial=linkedSpatialPosition(world);
 float z=spatial.z,camera=max(.45,uSharedCameraDistance);
 float perspective=camera/max(.45,camera-z);
 vec2 clip=vec2(spatial.x/max(.001,uAspect),spatial.y)*perspective*linkedExtraPerspective(perspective)*linkedSpatialZoom();
 gl_Position=vec4(clip,databaseClipDepth(z,camera),1.0);
 float extreme=smoothstep(3.6,8.0,-world.z);
 vDepth=smoothstep(-3.0,.65,world.z)-extreme;vData=aNeuralData;vSignal=neuralLivingSignal(aNeuralData);
 float role=aNeuralData.z,grain=aNeuralData.w;
 float size=role<.5?3.15:role<1.5?2.95:role<2.5?2.35:role<3.5?4.0:2.8;
 size*=grain>.983?1.35:grain<.24?.82:1.0;
 gl_PointSize=size*uPixelRatio*(uPointSize/2.1)*mix(.72,1.16,max(0.0,vDepth))*clamp(perspective,mix(.70,.28,extreme),1.30);
 vQuality=float(gl_VertexID)<uBaseDetail?1.0:uDetailMix;
}`;
const fragment=`#version 300 es
precision highp float;
uniform vec3 uColor,uAccent;
uniform float uOpacity,uBrightness,uLines;
in vec4 vData;
in float vDepth,vSignal,vQuality;
out vec4 outColor;
${neuralRaster}
void main(){
 if(uLines>1.5){
  float light=vData.z>8.5?.030+.080*vSignal:.006+.012*vSignal;
  vec3 color=mix(uColor,uAccent,.30+.20*sin(vData.w*6.283));
  outColor=vec4(color,light*uOpacity);
 }else if(uLines>.5){
  bool gap=vData.z>4.5&&vData.z<5.5;
  // A gap has absolutely no independent clock or idle lightning.
  float alpha=gap?vSignal*.70:(vData.x<0.0?.19+vSignal*.20:.30+vSignal*.25)*mix(.48,1.0,max(0.0,vDepth))*mix(1.0,.52,max(0.0,-vDepth));
  vec3 color=mix(uColor,uAccent,.12+.78*vData.w);
  color=pow(max(color,vec3(.001)),vec3(1.35));
  outColor=vec4(mix(color,vec3(.96,.97,1.0),min(.75,vSignal*.7)),alpha*uOpacity);
 }else{
  outColor=neuralParticle(gl_PointCoord,uColor,uAccent,uBrightness,uOpacity,vDepth,vSignal,vData.z,vData.w);
  outColor.a*=vQuality;
 }
}`;
/** Database-only detail allocation in the original particle context. Same
 * projection, shared clock, graph attributes and material as structural points.
 * No RAF, extra WebGL context, particle remount or per-frame geometry upload. */
export function createDatabaseFilaments(renderer){
 const gl=renderer.gl,program=renderer.createProgram(vertex,fragment),buffers=[];
 const oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),oldBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 function batch(g){const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  for(const [name,data,size]of [['aPosition',g.positions,3],['aTangent',g.tangents,3],['aNeuralData',g.meta,4]]){
   const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   const loc=gl.getAttribLocation(program,name);if(loc>=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);}
  }return {vao,count:g.count};
 }
 const detail=batch(createDatabaseField(DATABASE_DETAIL.ultra,true)),lines=batch(createDatabaseFilamentGeometry()),membranes=batch(createSynapticMembranes()),background=batch(createDatabaseBackgroundField());
 gl.bindVertexArray(oldVAO);gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer);
 const names=['uDatabaseOrbit','uTime','uAspect','uPointer','uPixelRatio','uPointSize','uColor','uAccent','uOpacity','uBrightness','uLines','uDetailMix','uBaseDetail','uNeuralPulses[0]','uNeuralNodes[0]','uNeuralNodeAges[0]','uNeuralPaths','uSpatialPosition','uSpatialScale','uSpatialRotation','uSharedCameraDistance','uSharedDepthRange','uSharedPerspectiveStrength'];
 const uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
 const rotation=new Float32Array(9);let quality=getPresentation().resolvedQuality==='ultra'?1:0,lastTime=null;
 return {
  get detailCount(){return quality>.001?DATABASE_DETAIL.ultra:DATABASE_DETAIL.performance;},
  draw(system,visibility,{particles=true,filaments=true}={}){
   const s=system.state,pose=s.renderedSpatial||system.getCurrentParticleSpatial(),palette=sampleScenePalette('database').colors;
   const dt=lastTime===null?0:Math.max(0,Math.min(.1,s.time-lastTime));lastTime=s.time;
   const wanted=getPresentation().resolvedQuality==='ultra'?1:0;
   quality+= (wanted-quality)*(s.time===0?1:1-Math.exp(-dt*4));
   const savedVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),savedProgram=gl.getParameter(gl.CURRENT_PROGRAM);
   const blend=[gl.getParameter(gl.BLEND_SRC_RGB),gl.getParameter(gl.BLEND_DST_RGB),gl.getParameter(gl.BLEND_SRC_ALPHA),gl.getParameter(gl.BLEND_DST_ALPHA)];
   gl.useProgram(program);gl.uniform2fv(uniforms.uDatabaseOrbit,system.databaseOrbit.value);
   gl.uniform1f(uniforms.uTime,s.time);gl.uniform1f(uniforms.uAspect,s.aspect);gl.uniform2f(uniforms.uPointer,s.pointer[0],s.pointer[1]);
   gl.uniform1f(uniforms.uPixelRatio,s.pixelRatio);gl.uniform1f(uniforms.uPointSize,s.pointSize);gl.uniform1f(uniforms.uDetailMix,quality);
   gl.uniform3fv(uniforms.uColor,palette.primary);gl.uniform3fv(uniforms.uAccent,palette.secondary);gl.uniform1f(uniforms.uBrightness,system.particleBrightness);
   gl.uniform1f(uniforms.uOpacity,visibility*s.opacity);
   gl.uniform4fv(uniforms['uNeuralPulses[0]'],system.neuralSignals.pulses);gl.uniform1fv(uniforms['uNeuralNodes[0]'],system.neuralSignals.nodes);gl.uniform1fv(uniforms['uNeuralNodeAges[0]'],system.neuralSignals.nodeAges);gl.uniform1i(uniforms.uNeuralPaths,7);
   gl.uniform3f(uniforms.uSpatialPosition,pose.positionX,pose.positionY,pose.positionZ);gl.uniform3f(uniforms.uSpatialScale,pose.scaleX,pose.scaleY,pose.scaleZ);
   gl.uniformMatrix3fv(uniforms.uSpatialRotation,false,foundationRotationMatrix(pose,rotation));
   gl.uniform1f(uniforms.uSharedCameraDistance,pose.cameraDistance);gl.uniform2f(uniforms.uSharedDepthRange,pose.minZ,pose.maxZ);gl.uniform1f(uniforms.uSharedPerspectiveStrength,pose.perspectiveStrength);
   try{
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(particles){
     gl.uniform1f(uniforms.uLines,0);gl.uniform1f(uniforms.uBaseDetail,DATABASE_DETAIL.performance);gl.bindVertexArray(detail.vao);gl.drawArrays(gl.POINTS,0,this.detailCount);
     gl.uniform1f(uniforms.uBaseDetail,4500);gl.bindVertexArray(background.vao);gl.drawArrays(gl.POINTS,0,quality>.001?background.count:4500);
    }
    if(filaments){gl.bindVertexArray(membranes.vao);gl.uniform1f(uniforms.uLines,2);gl.drawArrays(gl.TRIANGLES,0,membranes.count);gl.bindVertexArray(lines.vao);gl.uniform1f(uniforms.uLines,1);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.LINES,0,lines.count);}
   }finally{gl.blendFuncSeparate(...blend);gl.bindVertexArray(savedVAO);gl.useProgram(savedProgram);}
  },
  destroy(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(detail.vao);gl.deleteVertexArray(lines.vao);gl.deleteVertexArray(membranes.vao);gl.deleteVertexArray(background.vao);gl.deleteProgram(program);},
 };
}
