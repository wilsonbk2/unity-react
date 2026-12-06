import { SUPERNOVA, shellClipRadius, smoothstep } from './supernovaGeometry.js';

// One bounded view shared by native and optical Chaos anatomy. No new mesh, emitter,
// particle identity, simulation clock or global camera. Local Y runs down the
// old face; here it becomes distance across the basin, with original Z relief.
export const CHAOS_VIEW = Object.freeze({ elevation: 25, oblique: -9,
  focalDistance: 3.8, spread: 1.72, cavityDrop: 0.86,
  centerX: 0.60, centerY: 0.56 });

export function createChaosView(aspect) {
  const elevation = CHAOS_VIEW.elevation * Math.PI / 180;
  const yaw = CHAOS_VIEW.oblique * Math.PI / 180;
  const compact = smoothstep(0.55, 1.4, aspect);
  return { aspect, radius: shellClipRadius(aspect),
    spread: CHAOS_VIEW.spread * (0.55 + 0.45 * compact),
    cx: ((0.55 + (CHAOS_VIEW.centerX - 0.55) * compact) * 2 - 1) * aspect,
    cy: 1 - CHAOS_VIEW.centerY * 2,
    ce: Math.cos(elevation), se: Math.sin(elevation),
    cyaw: Math.cos(yaw), syaw: Math.sin(yaw) };
}

/** Output: projected world X/Y, camera depth, perspective size multiplier.
 * Radius-dependent recession exposes the existing hollow interior as a deep
 * basin. It is zero at/above the rim; D3.4 shelves use this same recession
 * field so optical material and native particles remain connected. The original relief becomes vertical relief.
 */
export function projectChaosLocal(x, y, relief, view, out, offset = 0) {
  const rx = x / SUPERNOVA.axisX, ry = y / SUPERNOVA.axisY;
  const radius2 = rx * rx + ry * ry;
  const recession = radius2 >= 0.98 * 0.98 ? 0
    : 1 - smoothstep(0.12, 0.98, Math.sqrt(radius2));
  const height = relief * 1.05 - CHAOS_VIEW.cavityDrop * recession;
  const across = x * view.cyaw - y * view.syaw;
  const distance = x * view.syaw + y * view.cyaw;
  const depth = distance * view.ce + height * view.se;
  const perspective = CHAOS_VIEW.focalDistance / (CHAOS_VIEW.focalDistance - depth);
  const scale = view.radius * view.spread * perspective;
  out[offset] = view.cx + across * scale;
  out[offset + 1] = view.cy + (height * view.ce - distance * view.se) * scale;
  out[offset + 2] = depth * view.radius * 0.65;
  out[offset + 3] = perspective;
  return out;
}

/** A restrained pull-back/settle carried by the EXISTING continuous Chaos
 * weight. Zero displacement and derivative at both endpoints, no timer to
 * reset on reversal/interruption; reduced-motion settled weights bypass it.
 * The large artistic change comes from the view above, not this small dolly.
 */
export function chaosArrivalPose(pose, weight = 0) {
  if (!(weight > 0 && weight < 1)) return pose;
  const arrival = 16 * weight * weight * (1 - weight) * (1 - weight);
  return { ...pose, cameraDistance: pose.cameraDistance * (1 + 0.055 * arrival),
    rotationX: pose.rotationX + 2 * arrival };
}

// Lighting and structural strokes sample the same six-segment projected path.
// Bending in local space, BEFORE projection, preserves perspective along it.
export function sampleChaosFilament(nodes, ai, bi, edge, u, time, view, out) {
  const a = nodes[ai], b = nodes[bi];
  const dx = b.lx - a.lx, dy = b.ly - a.ly;
  const k = Math.min(5, Math.floor(u * 6)), f = u * 6 - k;
  const bend = Math.sin(time * 0.85 + edge * 1.71) * 0.28;
  const offset = v => Math.sin(Math.PI * v) * (bend
    + 0.12 * Math.sin(v * 15 + time * 1.2 + edge * 2.3));
  const o = offset(k / 6) * (1 - f) + offset((k + 1) / 6) * f;
  if (f === 0) return view.point(a.lx + dx * u - dy * o, a.ly + dy * u + dx * o,
    a.lz + (b.lz - a.lz) * u, out);
  // A pulse between vertices follows the rendered straight segment exactly,
  // rather than taking a subtly different perspective-curved shortcut.
  const lo = k / 6, hi = (k + 1) / 6, oz = b.lz - a.lz;
  const o0 = offset(lo), o1 = offset(hi), next = view.filamentScratch;
  view.point(a.lx + dx * lo - dy * o0, a.ly + dy * lo + dx * o0, a.lz + oz * lo, out);
  view.point(a.lx + dx * hi - dy * o1, a.ly + dy * hi + dx * o1, a.lz + oz * hi, next);
  for (let i = 0; i < 4; i++) out[i] += (next[i] - out[i]) * f;
  return out;
}

/** Slow critically damped local view response. Native particles and optics
 * receive the same pose; hotspot DOM drift remains completely independent.
 * Frozen native time (reduced motion) cannot advance this response. */
export function chaosPointerPose(pose, weight, pointer, time, state) {
  const dt = Math.max(0, Math.min(0.1, time - (state.time ?? time)));
  state.time = time;
  const omega = 1.35, decay = Math.exp(-omega * dt);
  for (let axis = 0; axis < 2; axis++) {
    const target = Math.max(-1, Math.min(1, pointer[axis] || 0));
    const error = state.position[axis] - target;
    const c = state.velocity[axis] + omega * error;
    state.position[axis] = target + (error + c * dt) * decay;
    state.velocity[axis] = (state.velocity[axis] - omega * c * dt) * decay;
  }
  if (!(weight > 0)) return pose;
  const influence = weight * weight * (3 - 2 * weight);
  return { ...pose,
    rotationY: pose.rotationY + state.position[0] * 1.25 * influence,
    rotationX: pose.rotationX - state.position[1] * 0.75 * influence,
    positionX: pose.positionX + state.position[0] * 0.018 * influence };
}
