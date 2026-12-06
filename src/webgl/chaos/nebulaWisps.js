import { chaosProbe } from '../../diagnostics/chaosProbe.js';
import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { getTheme,subscribePresentation } from '../../presentation/preferences.js';
import { sampleChaosFilament } from './chaosPerspective.js';
import { createNebulaLighting } from './nebulaLighting.js';
import { SUPERNOVA, hash01, shellRadius, shellDepth } from './supernovaGeometry.js';

// Full-shell material with a fixed 320-vertex budget. Periodic topology shares
// the closing seam. Uses the existing optical canvas, clock and A/B switch.
const COLS = 80, ROWS = 4;
const TAU = Math.PI * 2;
// Cached periodic shape animation: eight distinct silhouettes, eight deformed
// density frames each. Runtime interpolation makes shape evolution continuous.
const cloudCache = new Map();
const SHAPES = 8, FRAMES = 8;
function makeCloudAtlas(low) {
  const size = low ? 40 : 48;
  if (cloudCache.has(size)) return cloudCache.get(size);
  const atlas = [];
  for (let type = 0; type < SHAPES; type++) {
    const grid = Float32Array.from({ length: 32 * 32 }, (_, i) => hash01(i, 610 + type));
    const noise = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const at = (a, b) => grid[(b & 31) * 32 + (a & 31)];
      return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v)
        + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
    };
    const frames = [];
    for (let f = 0; f < FRAMES; f++) {
      const texture = document.createElement('canvas');
      texture.width = texture.height = size;
      const tc = texture.getContext('2d');
      if (!tc) return [];
      const pixels = tc.createImageData(size, size), phase = f / FRAMES * TAU;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const px = (x / (size - 1) - 0.5) * 2, py = (y / (size - 1) - 0.5) * 2;
        // Periodic curl distortion changes the silhouette and internal density.
        const nx = px + 0.13 * Math.sin(py * 5 + phase + type);
        const ny = py + 0.12 * Math.sin(px * 5 - phase + type * 2);
        let shape;
        const lobe = (cx, cy, rx, ry) => Math.exp(-2.5 * (((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2));
        switch (type) {
          case 0: shape = lobe(-0.25, 0.12, 0.65, 0.72) + lobe(0.27, -0.15, 0.5, 0.5); break; // billow
          case 1: shape = Math.exp(-18 * (ny - 0.3 * Math.sin(nx * 4)) ** 2 - nx * nx * 2); break; // curled wisp
          case 2: shape = Math.exp(-30 * (Math.hypot(nx + 0.1, ny) - 0.49) ** 2) * Math.max(0, 0.7 + nx); break; // crescent
          case 3: shape = lobe(-0.3, 0, 0.5, 0.42) + lobe(0.23, 0.28, 0.7, 0.26) + lobe(0.23, -0.28, 0.7, 0.26); break; // fork
          case 4: shape = lobe(-0.38, 0.25, 0.4, 0.48) + lobe(0.05, -0.1, 0.48, 0.4) + lobe(0.4, -0.3, 0.3, 0.4); break; // broken plume
          case 5: shape = Math.exp(-26 * (ny + 0.15 * Math.sin(nx * 7)) ** 2 - nx * nx * 1.4); break; // thin ribbon
          case 6: shape = lobe(0, 0, 0.85, 0.68) * (0.55 + 0.45 * Math.sin(nx * 7 + ny * 5 + phase)); break; // torn veil
          default: shape = lobe(-0.18, -0.2, 0.5, 0.62) + lobe(0.25, 0.22, 0.65, 0.4); // folded tuft
        }
        const edge = Math.max(0, 1 - px * px) * Math.max(0, 1 - py * py);
        const n = noise(nx * 4 + 12 + Math.cos(phase), ny * 4 + 12 + Math.sin(phase)) * 0.65
          + noise(nx * 10 + 15 - Math.sin(phase), ny * 10 + 15 + Math.cos(phase)) * 0.35;
        const k = (y * size + x) * 4;
        pixels.data[k] = type % 3 === 0 ? 161 : 112; pixels.data[k + 1] = type % 3 === 0 ? 151 : 177; pixels.data[k + 2] = 248;
        pixels.data[k + 3] = Math.round(Math.min(1, shape) * edge * Math.max(0, n - 0.12) * 235);
      }
      tc.putImageData(pixels, 0, 0); frames.push(texture);
    }
    atlas.push(frames);
  }
  cloudCache.set(size, atlas);
  return atlas;
}

// Recolor cached alpha silhouettes only when the theme changes. No noise,
// emitter, topology, channel or motion state is regenerated.
function tintCloudAtlas(atlas, palette) {
  return atlas.map((frames,type)=>frames.map(source=>{
    const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
    const g=c.getContext('2d');if(!g)return source;
    g.drawImage(source,0,0);g.globalCompositeOperation='source-in';
    g.fillStyle=type%3===0?palette.cloudA:palette.cloudB;g.fillRect(0,0,c.width,c.height);return c;
  }));
}
export function createNebulaWisps(ctx, { haze = true, low = false, lighting = true, lightingPalette } = {}) {
  const originals=haze?makeCloudAtlas(low):[];
  let textures=tintCloudAtlas(originals,getTheme().scenes.chaos),priorTextures=null,tintStart=0,themeId=getTheme().id;
  const unsubscribe=subscribePresentation(()=>{
    if(themeId===getTheme().id)return;
    themeId=getTheme().id;priorTextures=tintCloudAtlas(originals,sampleScenePalette('chaos').hex);textures=tintCloudAtlas(originals,getTheme().scenes.chaos);tintStart=performance.now();
    if(window.matchMedia('(prefers-reduced-motion:reduce)').matches)priorTextures=null;
  });
  // Forty sectors on EACH side guarantee full coverage. Stagger/jitter them
  // without reducing coverage; density and shape vary independently.
  const clouds = Array.from({ length: 80 }, (_, i) => ({
    angle: ((i % 40) + (i >= 40 ? 0.43 : 0) + (hash01(i, 510) - 0.5) * 0.6) / 40 * TAU,
    shelf: [0.78, 1.03, 1.32, 1.64][i % 4],
    reach: 0.08 + hash01(i, 512) * 0.12,
    width: 0.48 + hash01(i, 513) * 0.34,
    height: 0.23 + hash01(i, 514) * 0.22,
    phase: hash01(i, 515) * TAU,
    speed: 0.11 + hash01(i, 516) * 0.08,
    opacity: 0.65 + hash01(i, 517) * 0.22,
    twist: (hash01(i, 518) - 0.5) * 1.0,
    foreground: i % 7 === 0,
    texture: Math.floor(hash01(i, 519) * SHAPES),
  }));
  const nodes = Array.from({ length: COLS * ROWS }, (_, i) => {
    const angle = (i % COLS + (hash01(i, 310) - 0.5) * 0.8) / COLS * TAU;
    const v = (Math.floor(i / COLS) + (hash01(i, 311) - 0.5) * 0.7) / (ROWS - 1);
    // Stationary density envelope avoids the whole cloud rotating together.
    const cluster = Math.pow(0.5 + 0.5 * Math.sin(angle * 3 + 0.8
      + 0.6 * Math.sin(angle * 2 - 0.4)), 1.4);
    return { angle, v, cluster,
      phase: hash01(i, 312) * TAU, x: 0, y: 0,
      alpha: (0.12 + 0.88 * cluster)
        * (0.22 + 0.78 * Math.sin(Math.PI * Math.max(0, Math.min(1, v)))),
      knot: hash01(i, 314) >= 0.65,
    };
  });
  const cells = [], edges = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const i = row * COLS + col, next = row * COLS + (col + 1) % COLS;
    edges.push([i, next]);
    if (row < ROWS - 1) {
      if (hash01(i, 315) > 0.12) edges.push([i, i + COLS]);
      cells.push([i, next, next + COLS, i + COLS]);
      if (hash01(i, 313) > 0.73) edges.push([i, next + COLS]);
    }
  }
  // Fixed bands are precomputed: smooth light modulation never switches an
  // edge abruptly between brightness buckets during animation.
  const bands = Array.from({ length: 3 }, () => []);
  edges.forEach(([ai, bi], i) => {
    const strength = (nodes[ai].alpha + nodes[bi].alpha) * 0.5;
    if (strength >= 0.035) bands[Math.min(2, Math.floor(strength * 3))].push([ai, bi, i]);
  });
  const lights = lighting ? createNebulaLighting(ctx, nodes, edges, lightingPalette) : null;
  const cloudCenter = new Float64Array(4), cloudTangent = new Float64Array(4), nodePoint = new Float64Array(4);
  function drawCloudBanks(cx, cy, radius, time, foreground, view) {
    if (import.meta.env.DEV && chaosProbe.off('clouds-off')) return;
    if (!textures.length) return;
    if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit(foreground ? 'cloudForeground' : 'cloudBackground');
    const phase=Math.min(1,(performance.now()-tintStart)/800);
    const tint=phase*phase*(3-2*phase);
    if(tint>=1)priorTextures=null;
    const drawTexture=(type,index,x,y,w,h,alpha)=>{
      if(priorTextures){ctx.globalAlpha=alpha*(1-tint);ctx.drawImage(priorTextures[type][index],x,y,w,h);}
      ctx.globalAlpha=alpha*(priorTextures?tint:1);ctx.drawImage(textures[type][index],x,y,w,h);
    };
    ctx.save();
    ctx.globalCompositeOperation = foreground ? 'source-over' : 'lighter';
    ctx.shadowBlur = 0;
    for (const cloud of clouds) {
      if ((cloud.foreground && Math.sin(cloud.angle) > -0.1) !== foreground) continue;
      const breath = Math.sin(time * cloud.speed + cloud.phase);
      const a = cloud.angle + 0.03 * Math.sin(time * cloud.speed * 0.73 + cloud.phase);
      // Continuous inward transport: crossfade two travelling cohorts. A
      // cohort resets only at zero opacity, so no visible recycling jump.
      const travel = time * cloud.speed / TAU + cloud.phase / TAU;
      for (let cohort = 0; cohort < 2; cohort++) {
        const age = (travel + cohort * 0.5) % 1;
        const life = Math.sin(Math.PI * age) ** 2;
        const r = radius * shellRadius(a, time) * (cloud.shelf + (0.5 - age) * cloud.reach);
        const localRadius = r / radius;
        const center = view.point(Math.cos(a) * SUPERNOVA.axisX * localRadius,
          Math.sin(a) * SUPERNOVA.axisY * localRadius, shellDepth(a, time) * 0.38, cloudCenter);
        const tangent = view.point(Math.cos(a + 0.02) * SUPERNOVA.axisX * localRadius,
          Math.sin(a + 0.02) * SUPERNOVA.axisY * localRadius, shellDepth(a + 0.02, time) * 0.38, cloudTangent);
        const w = radius * cloud.width * (1 + breath * 0.07) * center[3] * 1.3;
        const h = radius * cloud.height * (1 - breath * 0.06) * center[3];
        const frame = ((travel * 0.71 + cohort * 0.37) % 1) * FRAMES;
        const index = Math.floor(frame), mix = frame - index;
        const opacity = cloud.opacity * life * (cloud.foreground ? 0.48 + 0.12 * breath : 1);
        ctx.save();
        ctx.translate(center[0], center[1]);
        ctx.rotate(Math.atan2(tangent[1] - center[1], tangent[0] - center[0]) + cloud.twist + 0.12 * Math.sin(time * cloud.speed * 0.67 + cloud.phase));
        drawTexture(cloud.texture,index,-w/2,-h/2,w,h,opacity*(1-mix));
        drawTexture(cloud.texture,(index+1)%FRAMES,-w/2,-h/2,w,h,opacity*mix);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  const point = new Float64Array(4);
  return {
    // Called after rim and dust to bring selected folds in front of the shell.
    drawForeground(cx, cy, radius, time, view) {
      drawCloudBanks(cx, cy, radius, time, true, view);
      if (!(import.meta.env.DEV && chaosProbe.off('lighting-off'))) {
        if (import.meta.env.DEV && chaosProbe.enabled && lights) chaosProbe.hit('lighting');
        lights?.draw(radius, time, view);
      }
    },
    destroy(){unsubscribe();priorTextures=null;textures=[];},
    draw(cx, cy, radius, time, view) {
      const palette=sampleScenePalette('chaos').hex;
      for (const p of nodes) {
        const fold = Math.sin(p.angle * 9 - time * 0.8 + p.v * 4);
        const a = p.angle + 0.035 * fold + 0.012 * Math.sin(time * 0.63 + p.phase);
        const width = 0.78 + 0.14 * p.cluster;
        // Different sectors lean inward/outward while local curls breathe.
        const bias = 0.035 * Math.sin(p.angle * 4 + 0.6);
        const depth = (p.v - 0.32) * width + bias
          + 0.036 * Math.sin(p.angle * 13 + time * 0.71 + p.v * 5)
          + 0.013 * Math.sin(time * 1.1 + p.phase);
        const r = radius * shellRadius(a, time) * (1 + depth);
        p.lx = Math.cos(a) * SUPERNOVA.axisX * r / radius;
        p.ly = Math.sin(a) * SUPERNOVA.axisY * r / radius;
        p.lz = shellDepth(a, time) * 0.38;
        const projected = view.point(p.lx, p.ly, p.lz, nodePoint);
        p.x = projected[0]; p.y = projected[1];
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowBlur = 0;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      drawCloudBanks(cx, cy, radius, time, false, view);
      // Shared nodes remain current for the independent optical lighting pass.
      if (import.meta.env.DEV && chaosProbe.off('folds-off')) { ctx.restore(); return; }
      if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit('folds');
      // Faint material between strands, with no blur or fullscreen pass.
      ctx.fillStyle = palette.haze;
      if (!(import.meta.env.DEV && (chaosProbe.off('rim-dust-off') || chaosProbe.off('wide-strokes-off')))) for (const cell of cells) {
        if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit('hazeCell');
        ctx.beginPath(); let alpha = 0;
        for (let j = 0; j < cell.length; j++) {
          const p = nodes[cell[j]];
          if (j) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
          alpha += p.alpha;
        }
        ctx.closePath(); ctx.globalAlpha = alpha * 0.009; ctx.fill();
      }
      // Each shared edge appears once. Brightness bins batch the whole web
      // into six strokes, avoiding individual shadows on hundreds of edges.
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        for (const [ai, bi, i] of bands[band]) {
          sampleChaosFilament(nodes, ai, bi, i, 0, time, view, point);
          ctx.moveTo(point[0], point[1]);
          for (let step = 1; step <= 6; step++) {
            sampleChaosFilament(nodes, ai, bi, i, step / 6, time, view, point);
            ctx.lineTo(point[0], point[1]);
          }
        }
        if (haze && !(import.meta.env.DEV && (chaosProbe.off('rim-dust-off') || chaosProbe.off('wide-strokes-off')))) {
          if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit('wideStroke');
          // A low-opacity wide under-stroke joins the soft cloud to the crisp
          // filament. Reuse the existing path; no runtime shadow/blur pass.
          ctx.strokeStyle = palette.secondary;
          ctx.globalAlpha = (0.009 + band * 0.008) * (0.85 + 0.15 * Math.sin(time * 0.7 + band));
          ctx.lineWidth = Math.max(1.8, radius * 0.024); ctx.stroke();
        }
        ctx.strokeStyle = palette.primary; ctx.globalAlpha = (0.03 + band * 0.03) * (0.85 + 0.15 * Math.sin(time * 0.7 + band));
        ctx.lineWidth = Math.max(1.2, radius * 0.013); ctx.stroke();
        ctx.strokeStyle = palette.highlight; ctx.globalAlpha = (0.055 + band * 0.065) * (0.85 + 0.15 * Math.sin(time * 0.7 + band));
        ctx.lineWidth = Math.max(0.45, radius * 0.0026); ctx.stroke();
      }
      ctx.fillStyle = palette.highlight;
      for (let i = 0; i < nodes.length; i++) {
        if (!nodes[i].knot) continue;
        const p = nodes[i]; ctx.globalAlpha = p.alpha * 0.38;
        const size = Math.max(0.6, radius * 0.004);
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.restore();
    },
  };
}
