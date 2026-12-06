import { chaosProbe } from '../diagnostics/chaosProbe.js';
import { sampleScenePalette } from '../presentation/scenePalettes.js';
import { getPresentation, subscribePresentation } from '../presentation/preferences.js';
import { useEffect, useRef } from 'react';
import './ChaosSupernovaScene.css';
import { createChaosCanvasView } from '../webgl/chaos/chaosProjection.js';
import { drawChaosGalaxies, getChaosGalaxyAtlas } from '../webgl/chaos/chaosGalaxies.js';
import { createNebulaWisps } from '../webgl/chaos/nebulaWisps.js';
import {
  SUPERNOVA, TAU, hash01, shellRadius, shellDepth,
  pulseEnvelope, smoothstep, fract,
} from '../webgl/chaos/supernovaGeometry.js';

// Chaos-only optical basin: shared projected strata, material and cavity dust.
// Authentic XMB stays absent here; Opening/Foundation remain unchanged.
const ejecta = Array.from({ length: 920 }, (_, i) => ({
  a: hash01(i, 41) * TAU,
  phase: hash01(i, 42),
  speed: 0.078 + hash01(i, 43) * 0.050,
  reach: 0.08 + hash01(i, 44) * 0.18,
  depth: hash01(i, 45),
  size: hash01(i, 46),
  bright: hash01(i, 47),
}));
function ringXY(a, t, view, scale = 1, out) {
  const r = shellRadius(a, t) * scale;
  const x = Math.cos(a) * SUPERNOVA.axisX * r;
  const y = Math.sin(a) * SUPERNOVA.axisY * r;
  return view.point(x, y, shellDepth(a, t) * 0.38, out);
}

const rimPoint = new Float64Array(4), dustPoint = new Float64Array(4);
function drawRim(ctx, view, r, t) {
  if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit('rim');
  const c=sampleScenePalette('chaos').css;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Nested, asymmetric open strata follow the basin's shared relief field.
  // Fine highlights sit inside broad low-opacity banks, never a glowing wire loop.
  const point = rimPoint;
  for (let layer = 0; layer < 12; layer++) {
    const radial = 0.69 + layer * 0.083;
    ctx.beginPath();
    const start = hash01(layer, 91) * TAU;
    const length = 3.7 + hash01(layer, 92) * 1.7;
    for (let i = 0; i <= 96; i++) {
      const a = start + length * i / 96 + t * 0.008;
      const local = radial + 0.018 * Math.sin(a * 5 + layer * 0.8 - t * 0.25);
      const [x, y] = ringXY(a, t, view, local, point);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineWidth = r * (0.018 + 0.006 * (layer % 3));
    ctx.strokeStyle = layer % 3 === 0 ? `rgba(${c.primary},0.035)` : `rgba(${c.secondary},0.045)`;
    ctx.stroke();
    ctx.lineWidth = Math.max(0.45, r * 0.0018);
    ctx.strokeStyle = layer < 4 ? `rgba(${c.highlight},0.16)` : `rgba(${c.haze},0.085)`;
    ctx.stroke();
  }
  ctx.restore();
}

function drawDust(ctx, view, r, t) {
  if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.hit('dust');
  const c=sampleScenePalette('chaos').css;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ejecta.length; i++) {
    const p = ejecta[i];
    const age = fract(p.phase + t * p.speed);
    const wave = pulseEnvelope(t, p.a);
    const lifeFade = smoothstep(0, 0.07, age) * (1 - smoothstep(0.60, 1, age));
    const alpha = lifeFade * (0.08 + wave * 0.19) * (0.36 + p.bright * 0.64);
    if (alpha < 0.014) continue;
    const along = 0.012 * Math.sin(age * 11 + p.a * 5);
    const radialPush = age * p.reach * (0.62 + wave * 0.22);
    const radial = shellRadius(p.a, t) * (0.72 + p.depth * 0.96) - radialPush * 0.18;
    const projected = view.point(Math.cos(p.a) * SUPERNOVA.axisX * radial - Math.sin(p.a) * along * 0.8,
      Math.sin(p.a) * SUPERNOVA.axisY * radial + Math.cos(p.a) * along * 0.8,
      shellDepth(p.a, t) * 0.38 + age * p.depth * 0.025, dustPoint);
    const [xx, yy] = projected;
    const size = (0.45 + p.size * 0.85 + p.depth * 0.9) * projected[3];
    ctx.fillStyle = p.bright > 0.9 ? `rgba(${c.highlight},${alpha})`
      : p.bright > 0.55 ? `rgba(${c.secondary},${alpha})`
        : `rgba(${c.primary},${alpha * 0.75})`;
    ctx.fillRect(xx, yy, size, size);
  }

  ctx.restore();
}


function draw(ctx, w, h, t, nebula = null, spatial, galaxies) {
  if (import.meta.env.DEV && chaosProbe.off('optical-off')) { ctx.clearRect(0, 0, w, h); return; }
  const view = createChaosCanvasView(w, h, spatial);
  const r = Math.min(h * SUPERNOVA.radiusInViewportHeight, w * 0.36);
  ctx.clearRect(0, 0, w, h);
  // Same projected anchors and native time for every optical constituent.
  // No independent screen-space pointer pan; particle hover remains native.
  drawChaosGalaxies(ctx, galaxies, w, h, t);
  nebula?.draw(0, 0, r, t, view);

  if (!(import.meta.env.DEV && chaosProbe.off('rim-dust-off'))) {
    if (!(import.meta.env.DEV && chaosProbe.off('rim-off'))) drawRim(ctx, view, r, t);
    if (!(import.meta.env.DEV && chaosProbe.off('dust-off'))) drawDust(ctx, view, r, t);
  }
  nebula?.drawForeground(0, 0, r, t, view);
}

export default function ChaosSupernovaScene({ active = false, visibility = 0, frameStateRef, onFrameReady }) {
  const canvasRef = useRef(null);
  const readyRef=useRef(onFrameReady);
  useEffect(()=>{readyRef.current=onFrameReady;},[onFrameReady]);
  // Pass scroll progress to the canvas without restarting its RAF loop.
  const visibilityRef = useRef(visibility);
  useEffect(() => { visibilityRef.current = visibility; }, [visibility]);
  useEffect(() => {
    if (!active) {
      if (canvasRef.current) canvasRef.current.style.opacity = '0';
      return undefined;
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !ctx) return undefined;
    // A/B switch for this experiment only; the installed base stays identical.
    const params = new URLSearchParams(window.location.search);
    const low = params.get('chaosQuality') === 'low';
    const opticalInterval = 1000 / (low ? 24 : 30);
    const nebula = params.get('chaosNebula') === 'off'
      ? null : createNebulaWisps(ctx, { haze: params.get('chaosHaze') !== 'off', low, lighting: params.get('chaosLighting') !== 'off' });
    const galaxies = getChaosGalaxyAtlas();
    let disposed = false; let raf = 0; let last = 0;
    function schedule() {
      if (!disposed && !document.hidden && !raf) raf = requestAnimationFrame(frame);
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = { w: 1, h: 1, dpr: 1 };
    const resize = () => {
      // Focus scales the bitmap in CSS, never the optical render resolution.
      const rect = canvas.parentElement.getBoundingClientRect();
      size.w = Math.max(1, rect.width); size.h = Math.max(1, rect.height);
      // Optical glow can render at CSS resolution without increasing the
      // native GPU particle canvas workload or changing its sharpness.
      // Bound optical fill cost on high-resolution screens. CSS geometry is
      // unchanged; the independent native particle canvas retains its detail.
      const pixelBudget = low || getPresentation().resolvedQuality === 'performance' ? 800000 : 1440000;
      size.dpr = Math.min(1, window.devicePixelRatio || 1, Math.sqrt(pixelBudget / (size.w * size.h)));
      canvas.width = Math.max(1, Math.floor(size.w * size.dpr));
      canvas.height = Math.max(1, Math.floor(size.h * size.dpr));
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      last = 0;
      if (reduced) {
        // Resizing clears a canvas. Redraw immediately in static mode rather
        // than waiting for an animation tick that may already be cancelled.
        cancelAnimationFrame(raf); raf = 0;
        draw(ctx, size.w, size.h, 0, nebula, frameStateRef?.current.spatial, galaxies);
      } else schedule();
    };
    let quality=getPresentation().resolvedQuality;
    const unpresentation=subscribePresentation(()=>{
      const next=getPresentation().resolvedQuality;
      if(next!==quality){quality=next;resize();return;}
      last=0;
      if(reduced)draw(ctx,size.w,size.h,0,nebula,frameStateRef?.current.spatial,galaxies);
      else schedule();
    });
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    function frame(now) {
      raf = 0;
      if (disposed) return;
      if (document.hidden) return;
      if (!reduced) schedule();
      if (now - last < opticalInterval && last !== 0) return;
      last = now;
      // Same phase as the structural particles, including remounts and pauses.
      const elapsed = reduced ? 0 : (frameStateRef?.current.time ?? 0);
      const opacity = frameStateRef?.current.chaosVisibility ?? visibilityRef.current;
      if (frameStateRef?.current.motion) {
        canvas.style.transition = 'none';
        canvas.style.opacity = String(opacity);
      }
      // The material remains alive for the entire visible exit fade.
      if (import.meta.env.DEV && chaosProbe.enabled) chaosProbe.span('opticalDraw', () => draw(ctx, size.w, size.h, elapsed, nebula, frameStateRef?.current.spatial, galaxies));
      else draw(ctx, size.w, size.h, elapsed, nebula, frameStateRef?.current.spatial, galaxies);
      readyRef.current?.();
      if (reduced) { cancelAnimationFrame(raf); raf = 0; }
    }
    function visibilityChanged() {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else { last = 0; schedule(); }
    }
    document.addEventListener('visibilitychange', visibilityChanged);
    schedule();
    return () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();unpresentation();nebula?.destroy?.();
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [active, frameStateRef]);
  return <canvas ref={canvasRef} className={`chaos-supernova-layer${active ? ' is-visible' : ''}`}
    style={{ opacity: 0 }} aria-hidden="true" />;
}
