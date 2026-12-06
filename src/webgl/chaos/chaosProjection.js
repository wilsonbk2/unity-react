import { createChaosView, projectChaosLocal } from './chaosPerspective.js';
import { worldCenter, shellClipRadius } from './supernovaGeometry.js';
import { foundationSpatialForScene, foundationRotationMatrix } from '../spatial/foundationSpatial.js';

/**
 * Inverse of the existing native particle vertex shader's Chaos projection.
 * Operates solely in the Chaos scene. We do not change the shared shader or
 * any stored 3D editor settings. Caller supplies the scene's live pose and
 * rotation matrix from the existing foundationSpatialForScene machinery.
 */
export function prepareChaosProjection(pose, rotationMatrix, aspect = null) {
  const camera = Math.max(0.45, Number(pose.cameraDistance) || 2.65);
  const minZ = Number.isFinite(pose.minZ) ? pose.minZ : -0.85;
  const maxZ = Number.isFinite(pose.maxZ) ? pose.maxZ : 1.15;
  const depthScale = Math.max(0.01, maxZ - minZ) * 0.5;
  const depthCenter = (minZ + maxZ) * 0.5;
  const zoom = 2.65 / camera;
  const pStrength = Math.max(0, Math.min(1, Number(pose.perspectiveStrength) || 0));
  const x = Number(pose.positionX) || 0;
  const y = Number(pose.positionY) || 0;
  const z = Number(pose.positionZ) || 0;
  const sx = Number(pose.scaleX) || 1;
  const sy = Number(pose.scaleY) || 1;
  const sz = Number(pose.scaleZ) || 1;
  const m = rotationMatrix;
  const axisAligned = m[0] === 1 && m[4] === 1 && m[8] === 1 &&
    m[1] === 0 && m[2] === 0 && m[3] === 0 && m[5] === 0 && m[6] === 0 && m[7] === 0;
  return { camera, minZ, maxZ, depthScale, depthCenter, zoom, pStrength,
    x, y, z, sx, sy, sz, rotationMatrix,
    axisAligned, inverseScaleX: 1 / sx, inverseScaleY: 1 / sy, inverseScaleZ: 1 / sz,
    view: aspect ? createChaosView(aspect) : null,
    center: aspect ? worldCenter(aspect) : null,
    radius: aspect ? shellClipRadius(aspect) : 1, point: new Float64Array(4) };
}

export function unprojectChaosRim(targetWorldX, targetWorldY, spatialZ, context, output, offset) {
  if (context.view) {
    projectChaosLocal((targetWorldX - context.center.x) / context.radius,
      -(targetWorldY - context.center.y) / context.radius, spatialZ - context.z,
      context.view, context.point);
    targetWorldX = context.point[0]; targetWorldY = context.point[1];
    spatialZ = context.z + context.point[2];
  }
  // Shader: depth remap -> perspective -> extra perspective -> linked zoom.
  const clipZ = Math.max(context.minZ, Math.min(context.maxZ,
    (spatialZ - 0.15) * context.depthScale + context.depthCenter));
  // Neutral Chaos settings are common. Algebraically invert perspective
  // once rather than dividing both XY coordinates and rotating by identity
  // for every particle. Non-neutral editor poses keep the general inverse.
  if (context.axisAligned && context.pStrength === 0) {
    const inverseCombined = Math.max(0.45, context.camera - clipZ) / 2.65;
    output[offset] = (targetWorldX * inverseCombined - context.x) * context.inverseScaleX;
    output[offset + 1] = (targetWorldY * inverseCombined - context.y) * context.inverseScaleY;
    output[offset + 2] = (spatialZ - context.z) * context.inverseScaleZ;
    return output;
  }
  const perspective = context.camera / Math.max(0.45, context.camera - clipZ);
  const extraPerspective = 1 + (perspective - 1) * context.pStrength;
  const combined = perspective * extraPerspective * context.zoom;
  const dx = targetWorldX / combined - context.x;
  const dy = targetWorldY / combined - context.y;
  const dz = spatialZ - context.z;

  // Rotation matrices are column-major and orthonormal in the native shader.
  // Inverse = transpose, followed by inverse per-axis scaling.
  const m = context.rotationMatrix;
  output[offset] = (m[0] * dx + m[1] * dy + m[2] * dz) / context.sx;
  output[offset + 1] = (m[3] * dx + m[4] * dy + m[5] * dz) / context.sy;
  output[offset + 2] = (m[6] * dx + m[7] * dy + m[8] * dz) / context.sz;
  return output;
}

/** Forward counterpart of the native vertex spatial projection. Scene motion
 * remains in the original shader; optics follow its live camera/pose instead
 * of floating over a separately tilted particle sculpture. */
export function forwardChaosPoint(input, context, out) {
  const m = context.rotationMatrix;
  const x = input[0] * context.sx, y = input[1] * context.sy, z = input[2] * context.sz;
  const sx = m[0]*x + m[3]*y + m[6]*z + context.x;
  const sy = m[1]*x + m[4]*y + m[7]*z + context.y;
  const sz = m[2]*x + m[5]*y + m[8]*z + context.z;
  const clipZ = Math.max(context.minZ, Math.min(context.maxZ,
    (sz - 0.15) * context.depthScale + context.depthCenter));
  const perspective = context.camera / Math.max(0.45, context.camera - clipZ);
  const combined = perspective * (1 + (perspective - 1) * context.pStrength) * context.zoom;
  out[0] = sx * combined; out[1] = sy * combined; out[2] = sz;
  return out;
}

export function createChaosCanvasView(width, height, livePose) {
  const aspect = width / Math.max(1, height);
  const pose = foundationSpatialForScene('chaos');
  const source = prepareChaosProjection(pose, foundationRotationMatrix(pose), aspect);
  const targetPose = livePose || pose;
  const target = prepareChaosProjection(targetPose, foundationRotationMatrix(targetPose));
  const local = new Float64Array(3), projected = new Float64Array(3);
  return { filamentScratch: new Float64Array(4), point(x, y, relief, out = new Float64Array(4)) {
    unprojectChaosRim(source.center.x + x * source.radius,
      source.center.y - y * source.radius, source.z + relief, source, local, 0);
    forwardChaosPoint(local, target, projected);
    out[0] = (projected[0] / aspect + 1) * width * 0.5;
    out[1] = (1 - projected[1]) * height * 0.5;
    out[2] = source.point[2]; out[3] = source.point[3];
    return out;
  } };
}
