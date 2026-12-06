import { createEcosystemUnderflowTarget } from './particles/ecosystemUnderflow.js';
/** Canonical target order. The two established targets retain their original
 * generation; active studies are authored in sculptureTargets.js.
 * Null slots retire artwork without renumbering any retained target. */
import { createSculptureTarget } from './particles/sculptureTargets.js';
const TAU = Math.PI * 2;
export const UNITY_STAGE_NAMES = ['Chaos','Foundation','Database','ETL','Application',null,null,'Ecosystem',null,null];
function hash(index, seed = 0) {
  const value =
    Math.sin(index * 12.9898 + seed * 78.233) *
    43758.5453;

  return value - Math.floor(value);
}

function defaultDepth(index, x, y) {
  const phase = hash(index, 100) * TAU;

  return (
    Math.sin(x * 1.6 + phase) * 0.13 +
    Math.cos(y * 1.9 + phase * 0.7) * 0.10 +
    (hash(index, 101) - 0.5) * 0.13
  );
}

function setPoint(
  array,
  index,
  x,
  y,
  z = defaultDepth(index, x, y),
) {
  const offset = index * 3;

  array[offset] = x;
  array[offset + 1] = y;
  array[offset + 2] = z;
}

function createTarget(count) {
  return new Float32Array(count * 3);
}

function foundationWave(x, layer) {
  const phase = layer * 0.72;

  const primary = Math.sin(x * 2.45 + phase);

  const secondary =
    Math.sin(x * 5.15 - layer * 0.38) * 0.22;

  const tertiary =
    Math.sin(x * 9.4 + layer * 0.61) * 0.07;

  return primary + secondary + tertiary;
}

function createChaos(count) {
  const target = createTarget(count);

  for (let i = 0; i < count; i += 1) {
    const angleSeed = hash(i, 1);
    const radiusSeed = hash(i, 2);
    const spiralSeed = hash(i, 4);

    const angle = angleSeed * TAU;

    const radius =
      Math.pow(radiusSeed, 1.55) * 1.22;

    const spiral =
      radius * (0.75 + spiralSeed * 1.35);

    const finalAngle = angle + spiral;

    const turbulence =
      (hash(i, 5) - 0.5) *
      (0.10 + radius * 0.11);

    const verticalCompression =
      0.64 + hash(i, 6) * 0.12;

    let x = Math.cos(finalAngle) * radius;

    let y =
      Math.sin(finalAngle) *
      radius *
      verticalCompression;

    x += Math.sin(finalAngle * 3.0) * turbulence;
    y += Math.cos(finalAngle * 2.0) * turbulence;

    y += 0.06;

    setPoint(target, i, x, y);
  }

  return target;
}

function createFoundation(count) {
  const target = createTarget(count);
  const layers = 9;

  for (let i = 0; i < count; i += 1) {
    const layer = i % layers;
    const baseT = hash(i, 10);

    const x = -1.32 + baseT * 2.64;

    const layerCenter =
      -0.72 + layer * 0.18;

    const amplitude =
      0.16 + layer * 0.013;

    const wave = foundationWave(x, layer);

    const thickness =
      (hash(i, 11) - 0.5) *
      (0.075 + layer * 0.004);

    const perspective =
      0.84 +
      0.16 *
        (
          1 -
          Math.min(1, Math.abs(layer - 4) / 4)
        );

    let y =
      layerCenter +
      wave * amplitude * perspective +
      thickness;

    y += Math.sin(x * 0.85) * 0.08;

    const xWarp =
      Math.sin(x * 2.1 + layer * 0.45) *
      0.025;

    setPoint(target, i, x + xWarp, y);
  }

  return target;
}

export function createUnityStoryTargets(
  particleCount = 18000,
) {
  return [
    createChaos(particleCount),
    createFoundation(particleCount),
    createSculptureTarget(0, particleCount),
    createSculptureTarget(1, particleCount),
    createSculptureTarget(2, particleCount),
    null, // Retired target slot; never a navigation destination.
    null, // Retired target slot; never a navigation destination.
    createEcosystemUnderflowTarget(particleCount), // Slot 7: native atmospheric volume, never a wave surface.
    null, // Retired target slot; never a navigation destination.
    null, // Retired target slot; never a navigation destination.
  ];
}
