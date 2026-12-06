/**
 * Unity Phase 6 — Opening-only luminous wave sheet.
 *
 * Draws a fine translucent spline-like surface on the EXISTING native XMB
 * canvas/context. No changes to the authentic Foundation wave programs,
 * geometry, shaders, or scene configuration. The path shares the Opening
 * particle ribbon's analytical centerline, tangent and normal equations.
 * Mesh is generated once; position/time/deformation are entirely on the GPU.
 */
import { foundationRotationMatrix } from '../spatial/foundationSpatial';

const VERTEX = `#version 300 es
precision highp float;
in vec2 aUV;
uniform float uTime;
uniform float uAspect;
uniform float uMobile;
uniform vec3 uPosition;
uniform vec3 uScale;
uniform mat3 uRotation;
uniform float uCameraDistance;
uniform float uPerspectiveStrength;
uniform vec2 uDepthRange;
out vec2 vUV;
out float vLight;
const float TAU = 6.283185307179586;
void main() {
  float theta = aUV.x * TAU;
  float s = sin(theta);
  float c = cos(theta);
  float sin2 = 2.0 * s * c;
  float cos2 = c*c - s*s;
  float s2 = sin2 * cos(0.65) - cos2 * sin(0.65);
  float c2 = cos2 * cos(0.65) + sin2 * sin(0.65);
  float fold = sin2 * cos(0.4) + cos2 * sin(0.4);
  float tangentFold = cos2 * cos(0.4) - sin2 * sin(0.4);
  float cx = 1.11 + 0.88*c + 0.10*fold;
  float cy = 0.035 + 0.57*s + 0.15*s2;
  float cz = 0.05 + 0.21 * (s * cos(0.45) + c * sin(0.45));
  float dx = -0.88*s + 0.20*tangentFold;
  float dy = 0.57*c + 0.30*c2;
  float inv = 1.0/max(0.15,length(vec2(dx,dy)));
  // A thin ribbon wave *inside* the particle sheet, not a competing structure.
  float v = aUV.y;
  float spread = 0.173 * v;
  float current = sin(theta * 4.0 - uTime * 0.46);
  vec3 p = vec3(
    cx + dy*inv*spread,
    cy - dx*inv*spread,
    cz + v*(0.16 + 0.075*sin2) + 0.045*fold*(0.48+0.52*abs(v))
        + 0.011*current*(1.0-v*v)
  );
  if (uMobile > 0.5) {
    p.x = (p.x - 1.05) * 0.43;
    p.y = p.y * 0.53 - 0.46;
    p.z *= 0.65;
  }
  vec3 spatial = uRotation * (p*uScale) + uPosition;
  float center = (uDepthRange.x+uDepthRange.y)*0.5;
  float depthScale = max(0.01,uDepthRange.y-uDepthRange.x)/2.0;
  float z = clamp((spatial.z - 0.15)*depthScale+center,uDepthRange.x,uDepthRange.y);
  float cam = max(0.45,uCameraDistance);
  float persp = cam/max(0.45,cam-z);
  float frame = 2.65/cam;
  float extra = mix(1.0,persp,clamp(uPerspectiveStrength,0.0,1.0));
  gl_Position = vec4(vec2(spatial.x/max(0.001,uAspect),spatial.y)*persp*extra*frame,-z/cam,1.0);
  vUV = aUV;
  vLight = 0.65 + 0.35*sin(theta*7.0 - uTime*0.58 + v*2.0);
}
`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUV;
in float vLight;
uniform float uTime;
uniform float uFilaments;
out vec4 fragColor;
void main() {
  vec3 cyan = vec3(0.27,0.67,0.94);
  vec3 violet = vec3(0.52,0.41,0.92);
  vec3 color = mix(cyan,violet,0.5+0.5*vUV.y);
  float edge = 1.0-0.6*abs(vUV.y);
  float pulse = 0.82 + 0.18*sin(uTime*0.63+vUV.x*16.0);
  float alpha = (uFilaments > 0.5 ? 0.235 : 0.105) * edge * pulse * vLight;
  fragColor = vec4(color,alpha);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Opening wave: cannot allocate shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Opening wave GLSL compilation: ${log}`);
  }
  return shader;
}

export function createOpeningRibbonWave(gl) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!program) throw new Error('Opening wave: cannot allocate program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Opening wave link: ${log}`);
  }

  const VA = 242, VB = 30;
  const uv = new Float32Array(VA * VB * 2);
  for (let v = 0; v < VB; v++) {
    for (let u = 0; u < VA; u++) {
      const i = (v * VA + u) * 2;
      uv[i] = u / (VA - 1);
      uv[i + 1] = v / (VB - 1) * 2 - 1;
    }
  }
  const triangles = [], filaments = [];
  for (let v = 0; v < VB - 1; v++) {
    for (let u = 0; u < VA - 1; u++) {
      const a = v * VA + u, b = a + 1, c = a + VA, d = c + 1;
      triangles.push(a,c,b,b,c,d);
    }
  }
  for (let v = 0; v < VB; v += 2) {
    for (let u = 0; u < VA - 1; u++) {
      const a = v * VA + u;
      filaments.push(a,a+1);
    }
  }
  const vao = gl.createVertexArray();
  const vertex = gl.createBuffer();
  const mesh = gl.createBuffer();
  const lines = gl.createBuffer();
  if (!vao || !vertex || !mesh || !lines) throw new Error('Opening wave: buffer allocation failed');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'aUV');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lines);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(filaments), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

  const u = Object.fromEntries([
    'uTime','uAspect','uMobile','uPosition','uScale','uRotation',
    'uCameraDistance','uPerspectiveStrength','uDepthRange','uFilaments',
  ].map((name)=>[name,gl.getUniformLocation(program,name)]));
  const matrix = new Float32Array(9);
  let destroyed = false;
  function render(time, spatial, aspect) {
    if (destroyed) return;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    gl.uniform1f(u.uTime,time);
    gl.uniform1f(u.uAspect,aspect);
    gl.uniform1f(u.uMobile,aspect < 0.86 ? 1 : 0);
    gl.uniform3f(u.uPosition,spatial.positionX,spatial.positionY,spatial.positionZ);
    gl.uniform3f(u.uScale,spatial.scaleX,spatial.scaleY,spatial.scaleZ);
    gl.uniformMatrix3fv(u.uRotation,false,foundationRotationMatrix(spatial,matrix));
    gl.uniform1f(u.uCameraDistance,spatial.cameraDistance);
    gl.uniform1f(u.uPerspectiveStrength,spatial.perspectiveStrength);
    gl.uniform2f(u.uDepthRange,spatial.minZ,spatial.maxZ);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh);
    gl.uniform1f(u.uFilaments,0);
    gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lines);
    gl.uniform1f(u.uFilaments,1);
    gl.drawElements(gl.LINES,filaments.length,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
    gl.depthMask(true);
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    gl.bindVertexArray(null);
    gl.deleteBuffer(vertex);gl.deleteBuffer(mesh);gl.deleteBuffer(lines);
    gl.deleteVertexArray(vao);gl.deleteProgram(program);
  }
  return { render, destroy };
}
