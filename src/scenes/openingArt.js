/**
 * Opening's approved V8.6 art values. Wave, structural current and sparkles
 * share a path, with deliberate layer-specific offsets retained for parity.
 * This module owns no canvas, GPU resources, settings or animation loop.
 */
export const OPENING_PATH = Object.freeze({
  approachStart: 0.27, approachEnd: 0.94,
  throatU: 0.46, throatWidth: 0.125,
  centerY: 0.01, centerAmplitude: 0.045, centerFrequency: 1.55,
  entryDrop: 0.02, entryEnd: 0.25,
  separation: 0.33, separationGrowth: 1.50, throatGap: 0.12,
  particleStartX: -0.50, particleLength: 2.46,
  waveStartX: -0.32, waveLength: 2.20,
  sparkleStartX: -0.26, sparkleLength: 2.20,
  sparkleSeparation: 0.26, sparkleGrowth: 1.48, sparkleThroatGap: 0.06,
});

export const OPENING_POSE = Object.freeze({
  positionX: 0, positionY: 0, positionZ: 0,
  rotationX: 0, rotationY: 0, rotationZ: 0,
  scaleX: 1, scaleY: 1, scaleZ: 1,
  cameraDistance: 2.65, perspectiveStrength: 0,
  minZ: -0.85, maxZ: 1.15,
});

export function openingWavePose(compact = false) {
  return compact ? { ...OPENING_POSE, positionX: -0.71, positionY: -0.48,
    scaleX: 0.63, scaleY: 0.60, scaleZ: 0.70 } : { ...OPENING_POSE };
}

const smooth = (lo, hi, x) => {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

export function sampleOpeningPath(u) {
  const p = OPENING_PATH;
  const approach = smooth(p.approachStart, p.approachEnd, u);
  const throat = Math.exp(-Math.pow((u - p.throatU) / p.throatWidth, 2));
  return {
    x: p.particleStartX + p.particleLength * u,
    y: p.centerY + p.centerAmplitude * Math.sin(Math.PI * u * p.centerFrequency)
      - p.entryDrop * smooth(0, p.entryEnd, u),
    separation: p.separation + p.separationGrowth * approach + p.throatGap * throat,
    throat,
  };
}

const glslNumber = value => Number.isInteger(value) ? `${value}.0` : String(value);
export const openingGLSL = Object.freeze(Object.fromEntries(
  Object.entries(OPENING_PATH).map(([key, value]) => [key, glslNumber(value)]),
));
