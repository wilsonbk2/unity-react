import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { hash01 } from './supernovaGeometry.js';

export const UNITY_INFO_STAR = Object.freeze({ x: 0.27, y: 0.32 });
const COUNT = 520;

// A background batch in the existing structural particle program. Owns only
// a static buffer/VAO: no shader, context, animation clock or render loop.
export function createChaosStarField(renderer, program, attributes, uniforms) {
  const gl = renderer.gl;
  const seeds = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    seeds.set([hash01(i, 810), hash01(i, 811), hash01(i, 812), hash01(i, 813) * Math.PI * 2], i * 4);
  }
  const priorVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const priorBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  // Supply all active attributes even though star mode needs only aSeed.
  for (const [location, size] of [[attributes.seed, 4], [attributes.position, 3], [attributes.target, 3]]) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 16, 0);
  }
  gl.bindVertexArray(priorVAO); gl.bindBuffer(gl.ARRAY_BUFFER, priorBuffer);
  return {
    draw(state, visibility) {
      const oldVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const oldProgram = gl.getParameter(gl.CURRENT_PROGRAM);
      gl.useProgram(program); gl.bindVertexArray(vao);
      gl.uniform1f(uniforms.starField, 1);
      gl.uniform1f(uniforms.time, state.time);
      gl.uniform1f(uniforms.pixelRatio, state.pixelRatio);
      gl.uniform2f(uniforms.pointer, state.pointer[0], state.pointer[1]);
      const palette=sampleScenePalette('chaos').colors;
      gl.uniform3fv(uniforms.color, palette.secondary);
      gl.uniform3fv(uniforms.accentColor, palette.highlight);
      gl.uniform1f(uniforms.opacity, visibility);
      gl.uniform1f(uniforms.brightness, 1.15);
      gl.uniform1f(uniforms.glow, 0.18);
      gl.drawArrays(gl.POINTS, 0, COUNT);
      gl.uniform1f(uniforms.starField, 0);
      gl.bindVertexArray(oldVAO); gl.useProgram(oldProgram);
    },
    destroy() {
      gl.deleteVertexArray(vao); gl.deleteBuffer(buffer);
    },
  };
}
