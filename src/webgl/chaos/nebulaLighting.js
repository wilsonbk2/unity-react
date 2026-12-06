import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { sampleChaosFilament } from './chaosPerspective.js';
import { hash01 } from './supernovaGeometry.js';

// Lighting colors are independent from cloud/geometry configuration so future
// scene controls can pass another palette without rebuilding either engine.
export const DEFAULT_NEBULA_LIGHTING = Object.freeze({
  halo: '#429aff', strand: '#80d7ff', core: '#effbff',
});

function makeGlow(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.12, color + 'b0');
  gradient.addColorStop(0.45, color + '30');
  gradient.addColorStop(1, color + '00');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

/** Read shared vertices, never mutate the approved filament geometry. */
export function createNebulaLighting(ctx, nodes, edges, palette = {}) {
  // Restrict inputs to six-digit hex because alpha is appended for glow stops.
  const colors = { ...DEFAULT_NEBULA_LIGHTING };
  for (const key of Object.keys(colors)) {
    if (/^#[0-9a-f]{6}$/i.test(palette[key] || '')) colors[key] = palette[key];
  }
  const glow = makeGlow(colors.halo);
  // Five independent bounded channels. Absolute-time seeds preserve routes
  // across remounts and frame-rate changes, without a repeating fixed sequence.
  const adjacency = Array.from({ length: nodes.length }, () => []);
  edges.forEach(([a, b], edge) => {
    adjacency[a].push({ a, b, from: a, to: b, edge, reverse: false });
    adjacency[b].push({ a, b, from: b, to: a, edge, reverse: true });
  });
  const channels = [10, 12, 11, 13, 14].map((period, lane) => ({ period, offset: lane * 2.71, index: null, event: null }));
  function makeEvent(lane, index, period) {
    const seed = index * 37 + lane * 104729;
    const random = salt => hash01(seed, 710 + salt);
    const category = random(0) < 0.52 ? 0 : random(0) < 0.84 ? 1 : 2;
    const distance = [3, 7, 13][category] + Math.floor(random(1) * [3, 4, 6][category]);
    const delay = 0.3 + random(2) * 1.7;
    const duration = 4.8 + random(3) * 3.5;
    const trail = [0.8, 2, 4][category] + random(4) * [1.2, 2, 3][category];
    const direction = random(5) < 0.5 ? -1 : 1;
    let current = (random(6) < 0.5 ? 80 : 160) + Math.floor(random(7) * 80);
    const route = [], visited = new Set([current]);
    for (let step = 0; step < distance; step++) {
      const candidates = adjacency[current].filter(edge => !visited.has(edge.to));
      if (!candidates.length) break;
      let selected = candidates[0], score = -Infinity;
      for (const edge of candidates) {
        const colDelta = ((edge.to % 80 - current % 80 + 120) % 80) - 40;
        const follows = colDelta * direction > 0;
        const value = random(20 + step * 9 + edge.edge) + (follows ? 0.5 : 0);
        if (value > score) { selected = edge; score = value; }
      }
      route.push(selected); current = selected.to; visited.add(current);
    }
    return { route, delay, duration: Math.min(duration, period - delay - 0.4), trail,
      travelFraction: 0.68 + random(8) * 0.28,
      speedCurve: 0.8 + random(9) * 0.5,
      strength: random(10) > 0.86 ? 1.15 : 0.72 + random(11) * 0.23,
      knotDuration: 1.3 + random(12) * 1.5 };
  }
  // The pulse follows the SAME six-segment polyline used by the base material.
  const point = new Float64Array(4);
  let projection;
  function sample(segment, u, time) {
    if (segment.reverse) u = 1 - u;
    sampleChaosFilament(nodes, segment.a, segment.b, segment.edge, u, time, projection, point);
  }
  return {
    draw(radius, time, view) {
      const palette=sampleScenePalette('chaos').hex;
      colors.strand=palette.secondary;colors.core=palette.highlight;
      projection = view;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.shadowBlur = 0; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let lane = 0; lane < channels.length; lane++) {
        const channel = channels[lane];
        const clock = Math.max(0, time) + channel.offset;
        const index = Math.floor(clock / channel.period);
        if (index !== channel.index) {
          channel.index = index;
          channel.event = makeEvent(lane, index, channel.period);
        }
        const event = channel.event;
        const age = clock - index * channel.period - event.delay;
        if (age <= 0 || age >= event.duration || !event.route.length) continue;
        const u = age / event.duration;
        const envelope = Math.sin(Math.PI * u) ** 2 * event.strength;
        const route = event.route;
        const head = Math.min(1, Math.pow(u / event.travelFraction, event.speedCurve)) * route.length;
        const start = Math.max(0, head - event.trail);
        function sampleDistance(distance) {
          const segment = Math.min(route.length - 1, Math.floor(distance));
          sample(route[segment], Math.min(1, distance - segment), time);
        }
        ctx.beginPath(); sampleDistance(start); ctx.moveTo(point[0], point[1]);
        // Include every underlying vertex: long trails cannot cut across turns.
        for (let step = Math.floor(start * 6) + 1; step < head * 6; step++) {
          sampleDistance(step / 6); ctx.lineTo(point[0], point[1]);
        }
        sampleDistance(head); ctx.lineTo(point[0], point[1]);
        ctx.strokeStyle = colors.strand; ctx.globalAlpha = envelope * 0.32;
        ctx.lineWidth = Math.max(2, radius * 0.019); ctx.stroke();
        ctx.strokeStyle = colors.core; ctx.globalAlpha = Math.min(1, envelope * 0.90);
        ctx.lineWidth = Math.max(0.8, radius * 0.004); ctx.stroke();
        sampleDistance(head);
        const x = point[0], y = point[1];
        if (glow) {
          // Local illumination reaches nearby strands and clouds; no fullscreen bloom.
          const size = radius * 0.23;
          ctx.globalAlpha = envelope * 0.85;
          ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
        }
        // A stationary junction swells/fades while the pulse travels away.
        const knot = nodes[route[0].from];
        const burst = Math.sin(Math.PI * Math.min(1, age / event.knotDuration)) ** 2;
        if (glow && burst > 0.001) {
          const size = radius * (0.14 + 0.12 * burst);
          ctx.globalAlpha = Math.min(1, burst * event.strength);
          ctx.drawImage(glow, knot.x - size / 2, knot.y - size / 2, size, size);
          ctx.fillStyle = colors.core; ctx.globalAlpha = burst * 0.95;
          ctx.beginPath(); ctx.arc(knot.x, knot.y, Math.max(0.9, radius * 0.006), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    },
  };
}
