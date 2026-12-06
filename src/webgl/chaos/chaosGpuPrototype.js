import { chaosGpuKernel } from './chaosGpuKernel.js';
import { getChaosEdgeSeeds, getChaosGeometryFrame, materializeChaosFrame, validateChaosState } from '../particles/particleChaos.js';
import { CHAOS_FLOW } from '../particles/particleChaosExplosion.js';
import { TAU, fract } from './supernovaGeometry.js';
import { getSceneAtProgress } from '../../scenes/scenePresets.js';

const AGE_WIDTH = 1024;
export const CHAOS_EPOCH_SECONDS = 256;
const frontOffsets = [0, .32, .71];

// Transform feedback is intentionally separate from the shared draw shader.
// It writes the existing local XYZ representation; no new canvas/context.
export function createChaosGpuSolver(gl, state, seedBuffer) {
  validateChaosState(state);
  const count = state.particleCount;
  const ageHeight = Math.max(1, Math.ceil(Math.ceil(count / 100) * (CHAOS_FLOW.tailEnd - CHAOS_FLOW.shellEnd) / AGE_WIDTH));
  const ages = new Float32Array(AGE_WIDTH * ageHeight);
  const jetSeeds = new Float64Array(ages.length * 2);
  for (let i = 0; i < count; i++) {
    const role = i % 100;
    if (role < CHAOS_FLOW.shellEnd || role >= CHAOS_FLOW.tailEnd) continue;
    const j = (Math.floor(i / 100) * (CHAOS_FLOW.tailEnd - CHAOS_FLOW.shellEnd) + role - CHAOS_FLOW.shellEnd) * 2;
    jetSeeds[j] = state.seedData[i * 4];
    jetSeeds[j + 1] = CHAOS_FLOW.tailSpeed + state.seedData[i * 4 + 1] * CHAOS_FLOW.tailVariation;
  }
  const source = getChaosEdgeSeeds(count);
  const edgeData = new Float32Array(count * 4);
  const origins = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const k = i * 5, j = i * 4;
    origins[i] = source[k];
    edgeData[j] = source[k + 1];
    edgeData[j + 1] = source[k + 2];
    edgeData[j + 2] = source[k + 3];
    edgeData[j + 3] = source[k + 4];
  }
  let epoch = 0;
  const frontAge = new Float32Array(3), frontSine = new Float32Array(3);
  let program, vertex, fragment, vao, feedback, edge, origin, output, texture, locations;
  const destroy = () => {
    if (texture) gl.deleteTexture(texture);
    if (feedback) gl.deleteTransformFeedback(feedback);
    if (vao) gl.deleteVertexArray(vao);
    if (edge) gl.deleteBuffer(edge);
    if (origin) gl.deleteBuffer(origin);
    if (output) gl.deleteBuffer(output);
    if (program) gl.deleteProgram(program);
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    program = vertex = fragment = vao = feedback = edge = origin = output = texture = null;
  };
  const compile = (shader, code) => {
    gl.shaderSource(shader, code); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  };
  const oldVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const oldArray = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const oldTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
  try {
    program = gl.createProgram(); vertex = gl.createShader(gl.VERTEX_SHADER); fragment = gl.createShader(gl.FRAGMENT_SHADER);
    vao = gl.createVertexArray(); feedback = gl.createTransformFeedback();
    edge = gl.createBuffer(); origin = gl.createBuffer(); output = gl.createBuffer(); texture = gl.createTexture();
    if (!program || !vertex || !fragment || !vao || !feedback || !edge || !origin || !output || !texture) throw new Error('Chaos GPU resource allocation failed');
    const kernel = chaosGpuKernel();
    compile(vertex, kernel.vertex); compile(fragment, kernel.fragment);
    gl.attachShader(program, vertex); gl.attachShader(program, fragment);
    gl.transformFeedbackVaryings(program, ['vPosition'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vertex); gl.deleteShader(fragment); vertex = fragment = null;
    locations = Object.fromEntries(['EpochTime','Explosions','JetAges','FrontAge','FrontSine','PhaseA','PhaseB','View','Angles','Origin','Scale','InverseRotation','Camera','DepthMap']
      .map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, edge);
    gl.bufferData(gl.ARRAY_BUFFER, edgeData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, origin);
    gl.bufferData(gl.ARRAY_BUFFER, origins, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, output); gl.bufferData(gl.ARRAY_BUFFER, count * 12, gl.DYNAMIC_COPY);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, AGE_WIDTH, ageHeight);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  } catch (error) { destroy(); throw error; }
  finally {
    gl.bindVertexArray(oldVao); gl.bindBuffer(gl.ARRAY_BUFFER, oldArray); gl.bindTexture(gl.TEXTURE_2D, oldTexture);
  }

  function update(frame, explosions) {
    const { time, projection: p } = frame, v = p.view, u = locations;
    // Rebase angular origins from the original double-precision seeds.
    // Never accumulate rounded phases, reset the scene clock, or allocate
    // another buffer. Only the small elapsed time within this epoch is float.
    const nextEpoch = Math.floor(time / CHAOS_EPOCH_SECONDS) * CHAOS_EPOCH_SECONDS;
    if (nextEpoch !== epoch) {
      for (let i = 0, k = 0; i < count; i++, k += 5) origins[i] = (source[k] + nextEpoch * source[k + 1]) % TAU;
      const binding = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      try {
        gl.bindBuffer(gl.ARRAY_BUFFER, origin);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, origins);
      } finally { gl.bindBuffer(gl.ARRAY_BUFFER, binding); }
      epoch = nextEpoch;
    }
    // Calculate only the wrapping phases in double precision. On a wrap a
    // float rounding error can move a tail to the other end of its trajectory.
    if (explosions) for (let i = 0, j = 0; i < ages.length; i++, j += 2) ages[i] = fract(jetSeeds[j] + time * jetSeeds[j + 1]);
    for (let i = 0; i < 3; i++) {
      const a = fract(time * CHAOS_FLOW.foldSpeed + frontOffsets[i]);
      frontAge[i] = a; frontSine[i] = Math.sin(Math.PI * a);
    }
    const programBefore = gl.getParameter(gl.CURRENT_PROGRAM);
    const vaoBefore = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const feedbackBefore = gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING);
    const bufferBefore = gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING);
    const discardBefore = gl.isEnabled(gl.RASTERIZER_DISCARD);
    const activeTexture = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const textureBefore = gl.getParameter(gl.TEXTURE_BINDING_2D);
    let begun = false, boundFeedback = false;
    try {
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (explosions) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AGE_WIDTH, ageHeight, gl.RED, gl.FLOAT, ages);
      gl.uniform1i(u.JetAges, 0); gl.uniform1i(u.Explosions, +explosions);
      gl.uniform1f(u.EpochTime, time - epoch);
      gl.uniform3fv(u.FrontAge, frontAge); gl.uniform3fv(u.FrontSine, frontSine);
      gl.uniform4f(u.PhaseA, (-time*.36)%TAU, (time*.19)%TAU, (time*.13)%TAU, (time*.41)%TAU);
      gl.uniform4f(u.PhaseB, (time*.52)%TAU, (time*.32)%TAU, (-time*.35)%TAU, frame.timeBreath);
      gl.uniform4f(u.View, v.cx, v.cy, v.radius, v.spread);
      gl.uniform4f(u.Angles, v.ce, v.se, v.cyaw, v.syaw);
      gl.uniform3f(u.Origin, p.x, p.y, p.z); gl.uniform3f(u.Scale, p.sx, p.sy, p.sz);
      // GLSL transpose below is encoded as a column-major inverse matrix.
      const m = p.rotationMatrix;
      inverse[0]=m[0]; inverse[1]=m[3]; inverse[2]=m[6];
      inverse[3]=m[1]; inverse[4]=m[4]; inverse[5]=m[7];
      inverse[6]=m[2]; inverse[7]=m[5]; inverse[8]=m[8];
      gl.uniformMatrix3fv(u.InverseRotation, false, inverse);
      gl.uniform4f(u.Camera, p.camera, p.minZ, p.maxZ, p.pStrength);
      gl.uniform2f(u.DepthMap, p.depthScale, p.depthCenter);
      gl.bindVertexArray(vao); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback); boundFeedback = true;
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, output);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS); begun = true;
      gl.drawArrays(gl.POINTS, 0, count);
    } finally {
      if (begun) gl.endTransformFeedback();
      if (boundFeedback) gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      if (!discardBefore) gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedbackBefore);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, bufferBefore);
      gl.bindVertexArray(vaoBefore); gl.useProgram(programBefore);
      gl.bindTexture(gl.TEXTURE_2D, textureBefore); gl.activeTexture(activeTexture);
    }
  }
  const inverse = new Float32Array(9);
  return { update, destroy, buffer: output, phaseBytes: ages.byteLength };
}

export function attachChaosGpuMotion(system, { recovered = false } = {}) {
  const gl = system.gl;
  const canvas = gl.canvas;
  let reference = recovered;
  let diagnostics = false;
  if (import.meta.env.DEV) {
    const query = new URLSearchParams(location.search);
    const probe = query.getAll('chaosProbe');
    reference ||= query.get('chaosMotion') === 'cpu' || probe.some(mode => mode !== 'baseline');
    diagnostics = query.has('chaosMotion') || probe.length > 0;
  }
  const update = system.updateAnimatedPositionBuffer;
  const structural = system.renderStructuralParticles;
  const progress = system.setProgress;
  let solver, lastFrame, lastExplosions, useOutput = false, disabled = false, status;
  let frames = 0, uploads = 0, handoffs = 0, initializations = 0;
  function setStatus(next) {
    if (status !== next) { status = next; canvas.dataset.chaosMotion = next; }
  }
  setStatus(recovered ? 'cpu-recovery' : reference ? 'cpu-reference' : 'waiting');
  let api;
  if (import.meta.env.DEV && diagnostics) {
    api = { snapshot: () => ({ status, frames, phaseUploadBytes: uploads, handoffs, initializations, particleCount: system.state.particleCount }) };
    window.unityChaosMotion = api;
  }
  function handoff() {
    if (!lastFrame) return;
    materializeChaosFrame(system.state, lastFrame, lastExplosions);
    system.positionDirty = true;
    lastFrame = null; useOutput = false;
    if (import.meta.env.DEV && diagnostics) handoffs++;
  }
  if (!reference) {
    system.setProgress = function (value) {
      if (lastFrame && getSceneAtProgress(value).id !== 'chaos') {
        handoff(); setStatus('cpu-transition');
      }
      return progress.call(this, value);
    };
    system.updateAnimatedPositionBuffer = function (...args) {
      useOutput = false;
      const s = this.state;
      if (disabled || gl.isContextLost() || this.bootEntrance?.active !== 0 ||
          this.particleSceneId !== 'chaos' || this.nativeMotion?.active ||
          s.stageTransitionActive || s.openingTransitionActive ||
          s.currentStageIndex !== 0 || s.openingState !== 'chaos') {
        handoff();
        if (!disabled) setStatus('cpu-transition');
        return update.apply(this, args);
      }
      try {
        const firstDispatch = !solver;
        solver ??= createChaosGpuSolver(gl, s, this.buffers.seed);
        const frame = getChaosGeometryFrame(s, s.time);
        const explosions = s.chaosExplosionsEnabled !== false;
        solver.update(frame, explosions);
        // Check once on initialization; no recurring error queries or readbacks.
        if (firstDispatch && gl.getError() !== gl.NO_ERROR) throw new Error('Chaos GPU first dispatch failed');
        lastFrame = frame; lastExplosions = explosions;
        useOutput = true; setStatus('gpu');
        if (import.meta.env.DEV && diagnostics) {
          if (firstDispatch) initializations++;
          frames++; if (explosions) uploads += solver.phaseBytes;
        }
        this.positionDirty = false;
        return 0;
      } catch (error) {
        console.warn('[Chaos motion] CPU fallback', error);
        disabled = true; setStatus('cpu-fallback');
        handoff(); solver?.destroy(); solver = null;
        return update.apply(this, args);
      }
    };
    system.renderStructuralParticles = function (...args) {
      if (!useOutput || !solver || gl.isContextLost()) return structural.apply(this, args);
      const cpu = this.buffers.position;
      this.buffers.position = solver.buffer;
      try { return structural.apply(this, args); }
      finally {
        this.buffers.position = cpu;
        const binding = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
        this.renderer.bindAttribute(cpu, this.attributes.position, 3);
        gl.bindBuffer(gl.ARRAY_BUFFER, binding);
      }
    };
  }
  return () => {
    system.setProgress = progress; system.updateAnimatedPositionBuffer = update; system.renderStructuralParticles = structural;
    solver?.destroy(); solver = null; lastFrame = null;
    delete canvas.dataset.chaosMotion;
    if (import.meta.env.DEV && api && window.unityChaosMotion === api) delete window.unityChaosMotion;
  };
}
