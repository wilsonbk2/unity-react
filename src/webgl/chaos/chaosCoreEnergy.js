import { fract, hash01, shellRadius, shellDepth, shellClipRadius,
  worldCenter, pulseEnvelope, smoothstep } from './supernovaGeometry.js';
import { CHAOS_FLOW } from '../particles/particleChaosExplosion.js';
import { SUPERNOVA, TAU } from './supernovaGeometry.js';
import { prepareChaosProjection, unprojectChaosRim } from './chaosProjection.js';
import { foundationRotationMatrix, foundationSpatialForScene } from '../spatial/foundationSpatial.js';

// A small secondary cohort in the ORIGINAL particle program/context. Existing
// sculpture slots, shader, samplers, identities and transitions are untouched.
// Absolute native time drives inward travel: no extra RAF or motion simulation.
export const CORE_CAPACITY = 1024;
export function createChaosCoreEnergy(renderer, attributes, uniforms) {
  const gl = renderer.gl;
  const positions = new Float32Array(CORE_CAPACITY * 3);
  const seeds = new Float32Array(CORE_CAPACITY * 4);
  const alpha = new Float32Array(CORE_CAPACITY);
  // Keep gl_VertexID outside the existing explosion-role branch. The center
  // has its own smooth lifetime, while arms/fronts keep their exact treatment.
  const indices = Uint16Array.from(Array.from({ length: CORE_CAPACITY }, (_, i) => i)
    .filter(i => i % 100 < CHAOS_FLOW.shellEnd));
  for (let i = 0; i < CORE_CAPACITY; i++) seeds.set([
    hash01(i, 1201), hash01(i, 1202), 0.18 + hash01(i, 1203) * 0.44, hash01(i, 1204),
  ], i * 4);
  const oldVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const oldBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const vao = gl.createVertexArray(), buffers = [];
  function buffer(data, usage) {
    const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b;
  }
  gl.bindVertexArray(vao);
  const positionBuffer = buffer(positions, gl.DYNAMIC_DRAW);
  const seedBuffer = buffer(seeds, gl.STATIC_DRAW);
  const alphaBuffer = buffer(alpha, gl.DYNAMIC_DRAW);
  renderer.bindAttribute(positionBuffer, attributes.position, 3);
  renderer.bindAttribute(positionBuffer, attributes.target, 3);
  renderer.bindAttribute(seedBuffer, attributes.seed, 4);
  renderer.bindAttribute(seedBuffer, attributes.sizeSeed, 1, gl.FLOAT, false, 16, 8);
  renderer.bindAttribute(alphaBuffer, attributes.presence, 1);
  const indexBuffer = gl.createBuffer(); buffers.push(indexBuffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(oldVAO); gl.bindBuffer(gl.ARRAY_BUFFER, oldBuffer);
  const rotation = new Float32Array(9);
  return {
    count: indices.length,
    draw(system, visibility) {
      const state = system.state, time = state.time;
      const pose = foundationSpatialForScene('chaos');
      const projection = prepareChaosProjection(pose, foundationRotationMatrix(pose, rotation), state.aspect);
      const aspect = state.aspect, center = worldCenter(aspect), radius = shellClipRadius(aspect);
      for (const i of indices) {
        const k = i * 4;
        const age = fract(seeds[k] + time * (0.052 + seeds[k + 1] * 0.026));
        const a = seeds[k + 1] * TAU + age * 0.62 + time * 0.018;
        const travel = 1.10 - age * 0.58;
        const distance = travel * shellRadius(a, time);
        const envelope = Math.sin(Math.PI * age);
        const x = Math.cos(a) * SUPERNOVA.axisX * distance;
        const y = -Math.sin(a) * SUPERNOVA.axisY * distance;
        const z = projection.z + shellDepth(a, time) * 0.38
          + envelope * (seeds[k + 3] - 0.5) * 0.055;
        unprojectChaosRim(center.x + x * radius, center.y + y * radius,
          z, projection, positions, i * 3);
        const surge = pulseEnvelope(time, a);
        alpha[i] = visibility * smoothstep(0, 0.08, age) * (1 - smoothstep(0.70, 1, age))
          * (0.12 + surge * 0.12) * (0.6 + seeds[k + 1] * 0.4);
      }
      const priorVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      const priorBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
      gl.bindBuffer(gl.ARRAY_BUFFER, alphaBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, alpha);
      // The standard shader already handles perspective, lighting, pointer and
      // scatter. Enable only its existing per-particle alpha input for this draw.
      gl.uniform1f(uniforms.motionActive, 1);
      gl.drawElements(gl.POINTS, indices.length, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(uniforms.motionActive, system.nativeMotion?.active ? 1 : 0);
      gl.bindVertexArray(priorVAO); gl.bindBuffer(gl.ARRAY_BUFFER, priorBuffer);
    },
    destroy() { buffers.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); },
  };
}
