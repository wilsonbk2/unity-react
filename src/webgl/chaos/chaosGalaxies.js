import { CHAOS_GALAXIES } from '../../content/chaosHotspots.js';

const CELL = 384;
const PRIMARY_SPIN = .043;
const opticalClocks = new WeakMap();
let closeup;
let atlas;

function paintSpiral(ctx, offset, seed, cooler) {
  ctx.save();
  ctx.translate(offset, 0);
  const c = CELL / 2;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const tau = Math.PI * 2;
  const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
  halo.addColorStop(0, '#f8e4dca0');
  halo.addColorStop(.10, '#c6aed053');
  halo.addColorStop(.30, cooler ? '#738db53a' : '#777ba63a');
  halo.addColorStop(.63, '#46608814');
  halo.addColorStop(1, '#34436500');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, CELL, CELL);

  // Seeded logarithmic arms with uneven star density, dust gaps and blue knots.
  // Baked into a reusable small stamp; no procedural sampling during frames.
  const ink = ['#aecaff', '#d2c9f6', '#8daef5', '#e8dcf3', '#fff3df'];
  for (let i = 0; i < 4900; i++) {
    const r = 4 + Math.pow(random(), 1.7) * (c - 9);
    const arm = i % 2;
    const noise = (random() + random() + random() - 1.5);
    const a = Math.log1p(r / 14) * 1.55 + arm * Math.PI + noise * (.43 + r / 220);
    const loose = i % 11 === 0 ? random() * tau : a;
    const falloff = 1 - r / c;
    const lane = noise > .06 && noise < .21 ? .28 : 1;
    const knot = .66 + .34 * Math.sin(r * .16 + arm * 1.3) ** 2;
    const bright = random();
    const size = .55 + bright * bright * (r < 45 ? 2.3 : 1.5);
    ctx.fillStyle = ink[r < 22 ? 4 : Math.floor(random() * 4)];
    ctx.globalAlpha = Math.min(1, (.16 + bright * .59) * falloff * knot * lane);
    ctx.fillRect(c + Math.cos(loose) * r, c + Math.sin(loose) * r, size, size);
  }
  ctx.globalAlpha = 1;
  const core = ctx.createRadialGradient(c, c, 0, c, c, 23);
  core.addColorStop(0, '#fff4e9f5');
  core.addColorStop(.15, '#f5dcccbb');
  core.addColorStop(.44, '#edcbd256');
  core.addColorStop(1, '#d2b8ee00');
  ctx.fillStyle = core;
  ctx.fillRect(c - 23, c - 23, 46, 46);
  ctx.restore();
}

export function getChaosGalaxyAtlas() {
  if (atlas !== undefined) return atlas;
  const image = document.createElement('canvas');
  image.width = CELL * 2;
  image.height = CELL;
  const ctx = image.getContext('2d');
  if (!ctx) return (atlas = null);
  paintSpiral(ctx, 0, 619, false);
  paintSpiral(ctx, CELL, 2197, true);
  return (atlas = image);
}

// Re-bake the exact same seed and geometry once at three times the sample
// density. The overview atlas and secondary galaxy keep their original pixels.
export function getChaosGalaxyCloseup() {
  if (closeup !== undefined) return closeup;
  const image = document.createElement('canvas');
  const density = 3;
  image.width = image.height = CELL * density;
  const ctx = image.getContext('2d');
  if (!ctx) return (closeup = null);
  ctx.scale(density, density);
  paintSpiral(ctx, 0, 619, false);
  return (closeup = image);
}

function opticalClock(canvas) {
  let clock = opticalClocks.get(canvas);
  if (!clock) opticalClocks.set(canvas, clock = { angle: 0, listener: null });
  return clock;
}

// The close-up shares the existing optical frame cadence, including its
// pause behavior. No independent canvas rendering loop is needed.
export function followChaosGalaxyRotation(canvas, listener) {
  if (!canvas) return () => {};
  const clock = opticalClock(canvas);
  clock.listener = listener;
  listener(clock.angle);
  return () => { if (clock.listener === listener) clock.listener = null; };
}

// Same two small blits in the existing Chaos optical pass. Rotate the spiral
// in its own disc plane rather than turning the whole inclined galaxy.
export function drawChaosGalaxies(ctx, image, w, h, t) {
  if (!image) return;
  const clock = opticalClock(ctx.canvas);
  clock.angle = t * PRIMARY_SPIN;
  clock.listener?.(clock.angle);
  const skyHeight = Math.min(h, window.innerHeight);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 2; i++) {
    const { x, y } = i ? CHAOS_GALAXIES.secondary : CHAOS_GALAXIES.primary;
    const size = i ? Math.min(112, Math.max(64, w * .074)) : Math.min(222, Math.max(106, w * .14));
    ctx.save();
    ctx.translate(w * x / 100, skyHeight * y / 100);
    ctx.rotate(i ? -.49 : .29);
    ctx.scale(1, i ? .45 : .59);
    ctx.rotate(t * (i ? -.027 : PRIMARY_SPIN));
    ctx.globalAlpha = i ? .54 : .88;
    ctx.drawImage(image, CELL * i, 0, CELL, CELL, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.restore();
}
