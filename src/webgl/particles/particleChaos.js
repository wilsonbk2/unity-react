import { writeChaosExplosion } from './particleChaosExplosion.js';
/**
 * Chaos / collapsed stellar basin — native structural shelves.
 *
 * The existing structural population is assigned shell, central side-tail and
 * billowing cap roles. All use the native shader and mouse interactions.
 *
 * Uses the existing ParticleSystem GPU shader, including its XYZ camera;
 * compensate the authored camera perspective to ensure depth does not pull
 * rim particles in front of / away from the optical rim in screen space.
 */
import {
  TAU, hash01, shellRadius, shellDepth,
  shellClipRadius, SUPERNOVA, worldCenter,
} from '../chaos/supernovaGeometry.js';
import { prepareChaosProjection, unprojectChaosRim } from '../chaos/chaosProjection.js';
import { foundationSpatialForScene, foundationRotationMatrix } from '../spatial/foundationSpatial.js';

export const CHAOS_VORTEX_SPIN = 0;
export const CHAOS_VORTEX_PULSE = 0.018;
export const CHAOS_VORTEX_SCALE = 1;
export const CHAOS_DEPTH_MIN = -0.90;
export const CHAOS_DEPTH_MAX = 0.90;

let cachedPose = null;
let cachedProjection = null;
function chaosProjection(aspect) {
  // The existing spatial settings layer caches its pose and invalidates it
  // when a user changes the 3D controls. No per-particle matrix allocations.
  const pose = foundationSpatialForScene('chaos');
  if (pose !== cachedPose || !cachedProjection || cachedProjection.view.aspect !== aspect) {
    cachedPose = pose;
    cachedProjection = prepareChaosProjection(pose, foundationRotationMatrix(pose), aspect);
  }
  return cachedProjection;
}

// Deterministic seeds never change with time, pose, or aspect. Keep double
// precision so caching preserves the original equations exactly.
let edgeSeeds = new Float64Array(0);
function ensureEdgeSeeds(count) {
  if (edgeSeeds.length >= count * 5) return;
  const next = new Float64Array(count * 5);
  next.set(edgeSeeds);
  for (let i = edgeSeeds.length / 5; i < count; i++) {
    const k = i * 5;
    next[k] = hash01(i, 1) * TAU;
    const radialSeed = hash01(i, 2), phase = hash01(i, 3), depthSeed = hash01(i, 4);
    next[k + 1] = 0.024 + 0.022 * hash01(i, 5);
    const band = (i % 100) % 4;
    const shelf = band === 0 ? 0.70 : band === 1 ? 0.96 : band === 2 ? 1.23 : 1.53;
    next[k + 2] = shelf + (radialSeed - 0.5) * (0.23 + band * 0.05);
    next[k + 3] = phase * TAU;
    next[k + 4] = (depthSeed - 0.5) * 0.28;
  }
  edgeSeeds = next;
}

const frameCache = new WeakMap();
function edgeFrame(state, targetTime, count = state.particleCount) {
  ensureEdgeSeeds(count);
  const time = Number.isFinite(targetTime) ? Math.max(0, targetTime) : 0;
  const aspect = Number.isFinite(state.aspect) && state.aspect > 0
    ? state.aspect : 16 / 9;
  const projection = chaosProjection(aspect);
  let frame = frameCache.get(state);
  if (!frame || frame.time !== time || frame.aspect !== aspect || frame.projection !== projection) {
    frame = { time, aspect, timeBreath: 0.012 * Math.sin(time * 0.83), projection, clipRadius: shellClipRadius(aspect), center: worldCenter(aspect) };
    frameCache.set(state, frame);
  }
  return frame;
}

function writeEdgePoint(i, output, k, frame) {
  const { time, projection, clipRadius, center } = frame;
  const seed = i * 5;
  const seedAngle = edgeSeeds[seed];

  // Continuous tangential advection, no per-frame randomness or phase snap.
  // On the visible connected silhouette these particles read as illuminated
  // material flowing along the same irregular perimeter.
  const angularSpeed = edgeSeeds[seed + 1];
  const angle = seedAngle + time * angularSpeed;
  const z = projection.z + shellDepth(angle, time) * 0.38 + edgeSeeds[seed + 4];

  // Persistent identities occupy continuous spiral shelves, not one thin ring.
  // Radial breathing is periodic: no recycling discontinuity in structural slots.
  const radiusFactor = edgeSeeds[seed + 2]
    + 0.018 * Math.sin(time * 0.32 + edgeSeeds[seed + 3]);

  const shellR = clipRadius * shellRadius(angle, time, frame.timeBreath) * radiusFactor;
  // Optical canvas has DOWN-positive Y; WebGL clip space has UP-positive Y.
  // Negate Y to map each unique jagged rim feature to the SAME screen side.
  // X is already aligned and must not be mirrored a second time.
  const outX = Math.cos(angle) * SUPERNOVA.axisX * shellR;
  const outY = -Math.sin(angle) * SUPERNOVA.axisY * shellR;

  // Exactly invert the CURRENT Chaos 3D pose and its custom perspective.
  // This avoids the projection mismatch that left large white particle clouds
  // over the cavity in the earlier stages.
  unprojectChaosRim(center.x + outX, center.y + outY, z, projection, output, k);
}

export function getVortexPoint(state, i, targetTime = state.time, output = [0, 0, 0]) {
  const frame = edgeFrame(state, targetTime, Math.max(state.particleCount, i + 1));
  if (!writeChaosExplosion(state, i, output, 0, frame)) writeEdgePoint(i, output, 0, frame);
  return output;
}

export function validateChaosState(state) {
  if (!state || !Number.isInteger(state.particleCount) || state.particleCount < 1 ||
      !(state.positionData instanceof Float32Array) ||
      state.positionData.length !== state.particleCount * 3 ||
      !(state.seedData instanceof Float32Array) ||
      state.seedData.length !== state.particleCount * 4) {
    throw new Error('Supernova Chaos requires valid particle XYZ/seed buffers');
  }
  return true;
}

export function updateChaosAnimation(state, targetTime = state.time) {
  validateChaosState(state);
  const output = state.positionData;
  const frame = edgeFrame(state, targetTime);
  for (let i = 0; i < state.particleCount; i++) {
    if (!writeChaosExplosion(state, i, output, i * 3, frame)) writeEdgePoint(i, output, i * 3, frame);
  }
  return output;
}

export function buildChaosTarget(state, destination, targetTime = state.time) {
  validateChaosState(state);
  if (!(destination instanceof Float32Array) || destination.length !== state.particleCount * 3) {
    throw new Error('Chaos transition destination length mismatch');
  }
  const frame = edgeFrame(state, targetTime);
  for (let i = 0; i < state.particleCount; i++) {
    if (!writeChaosExplosion(state, i, destination, i * 3, frame)) writeEdgePoint(i, destination, i * 3, frame);
  }
  return destination;
}

// Opt-in DEV consumer only. The normal CPU loop remains the reference.
export { edgeFrame as getChaosGeometryFrame };
export function getChaosEdgeSeeds(count) {
  ensureEdgeSeeds(count);
  return edgeSeeds;
}

// Recreate the last drawn GPU frame's source pose for the original CPU
// transition, using its captured time/aspect/projection (no GPU readback).
export function materializeChaosFrame(state, frame, explosionsEnabled) {
  const source = { seedData: state.seedData, chaosExplosionsEnabled: explosionsEnabled };
  for (let i = 0; i < state.particleCount; i++) {
    const k = i * 3;
    if (!writeChaosExplosion(source, i, state.positionData, k, frame)) writeEdgePoint(i, state.positionData, k, frame);
  }
}
