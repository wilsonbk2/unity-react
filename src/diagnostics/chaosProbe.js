/** Temporary, opt-in DEV diagnostics. Never imported by the shared preview renderer. */
const modes = ['baseline', 'optical-off', 'clouds-off', 'rim-dust-off', 'structural-draw-off', 'geometry-off', 'core-stars-off', 'css-effects-off', 'height-cache', 'rim-off', 'dust-off', 'folds-off', 'wide-strokes-off', 'lighting-off', 'core-off', 'stars-off', 'blend-off'];
const requestedModes = import.meta.env.DEV && typeof window !== 'undefined'
  ? new URLSearchParams(window.location.search).getAll('chaosProbe') : [];
const requested = import.meta.env.DEV && requestedModes.length === 1 ? requestedModes[0] : null;
const enabled = import.meta.env.DEV && modes.includes(requested);
let system = null, recording = false, started = 0, lastNative = 0, active = false;
let counts = {}, samples = {}, events = [], contexts = [], contextCount = 0;
let currentRelease = null, autoArmed = false;
const restore = [], seen = new WeakSet();
const count = (name, n = 1) => { if (recording && active) counts[name] = (counts[name] || 0) + n; };
const event = (type, detail = '') => {
  const entry = { at: performance.now(), type, detail: String(detail).slice(0, 500) };
  events.push(entry); if (events.length > 64) events.shift();
  console.info('[Chaos probe]', entry);
};
function sample(name, ms) {
  if (!recording || !active) return;
  const group = samples[name] ||= { n: 0, total: 0, max: 0, values: [] };
  group.n++; group.total += ms; group.max = Math.max(group.max, ms);
  // Bounded retained samples; aggregates cover the full recording.
  if (group.values.length < 2048) group.values.push(ms);
}
function measure(name, fn, receiver, args) {
  if (!recording || !active) return fn.apply(receiver, args);
  const start = performance.now();
  try { return fn.apply(receiver, args); } finally { sample(name, performance.now() - start); }
}
function settled(p) {
  return p?.particleSceneId === 'chaos' && !p.nativeMotion?.active &&
    !p.state.stageTransitionActive && !p.state.openingTransitionActive;
}
function wrap(target, key, replacement) {
  const original = target[key]; if (typeof original !== 'function') return;
  target[key] = replacement(original);
  restore.push(() => { target[key] = original; });
}
function summary() {
  const stats = Object.fromEntries(Object.entries(samples).map(([key, s]) => {
    const sorted = [...s.values].sort((a, b) => a - b);
    return [key, { n: s.n, mean: s.total / s.n, max: s.max,
      median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.floor(sorted.length * .95)], retained: sorted.length }];
  }));
  return { version: 2, mode: requested, developmentOnly: true, recording,
    elapsedMs: performance.now() - started, activeChaos: active, counts: { ...counts }, stats,
    lastNativeAgoMs: lastNative ? performance.now() - lastNative : null,
    visibility: document.visibilityState, boot: document.documentElement.dataset.unityBoot,
    contexts: [...contexts], events: [...events], viewport: [innerWidth, innerHeight, devicePixelRatio],
    particleCount: system?.state.particleCount,
    motion: window.unityChaosMotion?.snapshot() ?? { status: 'cpu' },
    note: 'CPU submission timings and API call counts; no hardware GPU timer. Percentiles use first 2048 retained samples.' };
}
function dispose() { currentRelease?.(); recording = false; restore.reverse().forEach(fn => fn()); restore.length = 0; document.documentElement.removeAttribute('data-unity-chaos-probe'); delete window.unityChaosProbe; }
if (enabled) {
  // Observe submissions across the actual page contexts, not a replacement renderer.
  for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'bufferData', 'bufferSubData', 'texSubImage2D']) {
    wrap(WebGL2RenderingContext.prototype, key, fn => function (...args) {
      count('gl.' + key); if (key === 'bufferSubData' || key === 'bufferData') { const data = args[key === 'bufferData' ? 1 : 2]; count('gl.uploadBytes', data?.byteLength || (typeof data === 'number' ? data : 0)); }
      if (key === 'texSubImage2D') count('gl.textureUploadBytes', args[8]?.byteLength || 0);
      return fn.apply(this, args);
    });
  }
  for (const key of ['createBuffer','deleteBuffer','createTexture','deleteTexture','createProgram','deleteProgram','createVertexArray','deleteVertexArray','createFramebuffer','deleteFramebuffer','createRenderbuffer','deleteRenderbuffer']) {
    wrap(WebGL2RenderingContext.prototype, key, fn => function (...args) { count('gl.' + key); return fn.apply(this, args); });
  }
  for (const key of ['drawImage','stroke','fill','fillRect','clearRect','putImageData']) {
    wrap(CanvasRenderingContext2D.prototype, key, fn => function (...args) { count('canvas.' + key); return fn.apply(this, args); });
  }
  wrap(HTMLCanvasElement.prototype, 'getContext', fn => function (...args) {
    const ctx = fn.apply(this, args);
    if (ctx && !seen.has(ctx)) { seen.add(ctx); contextCount++;
      if (contexts.length < 512) contexts.push({ id: contextCount, kind: args[0], className: String(this.className), width: this.width, height: this.height, at: performance.now() });
    }
    return ctx;
  });
  const listen = (target, type, fn) => { target.addEventListener(type, fn, true); restore.push(() => target.removeEventListener(type, fn, true)); };
  for (const type of ['webglcontextlost','webglcontextrestored']) listen(document, type, e => event(type, JSON.stringify({ canvas: e.target?.className, statusMessage: e.statusMessage || '' })));
  listen(document, 'visibilitychange', () => event('visibility', document.visibilityState));
  listen(window, 'error', e => event('error', e.message));
  listen(window, 'unhandledrejection', e => event('rejection', e.reason));
  listen(window, 'pagehide', () => event('pagehide'));
  const style = document.createElement('style');
  style.textContent = 'html[data-unity-chaos-probe="blend-off"] .chaos-supernova-layer{mix-blend-mode:normal!important} html[data-unity-chaos-probe="css-effects-off"] .story-world,html[data-unity-chaos-probe="css-effects-off"] .story-world *{mix-blend-mode:normal!important;filter:none!important;backdrop-filter:none!important}';
  document.head.append(style); restore.push(() => style.remove());
  window.unityChaosProbe = {
    modes, mode: requested,
    begin() { if (!active) throw new Error('Wait for settled Chaos before beginning.'); counts = {}; samples = {}; started = performance.now(); lastNative = 0; recording = true; event('begin', requested); },
    end() { recording = false; event('end', requested); return summary(); },
    snapshot: summary,
    samplePositions() {
      if (recording) throw new Error('End measurement before sampling positions.');
      const data = system?.state.positionData; if (!data) return null;
      const bits = new Uint32Array(data.buffer, data.byteOffset, data.length);
      let hash = 2166136261; for (let i = 0; i < bits.length; i++) hash = Math.imul(hash ^ bits[i], 16777619);
      return { hash: hash >>> 0, values: data.length, time: system.state.time };
    },
    save() { const blob = new Blob([JSON.stringify(summary(), null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'chaos-probe-' + requested + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
    // Explicit snapshot only: getError may synchronize, so never poll it per frame.
    sampleGL() { if (recording) throw new Error('End measurement before sampling GL errors.'); const gl = system?.gl; return gl ? { lost: gl.isContextLost(), error: gl.getError() } : null; },
    dispose,
  };
  if (import.meta.hot) import.meta.hot.dispose(dispose);
  event('installed', requested);
}
export const chaosProbe = {
  enabled,
  hit(name) { count('part.' + name); },
  off(mode) { return enabled && active && requested === mode; },
  span(name, fn) { return enabled ? measure(name, fn, null, []) : fn(); },
  attach(particles) {
    if (!enabled) return () => {};
    currentRelease?.();
    system = particles;
    const ownRestore = [];
    const autoSeconds = Number(new URLSearchParams(location.search).get('chaosProbeAuto'));
    let autoWarm = 0, autoEnd = 0;
    ownRestore.push(() => { clearTimeout(autoWarm); clearTimeout(autoEnd); });
    const instrument = (key, replacement) => { const original = particles[key]; particles[key] = replacement(original); ownRestore.push(() => { particles[key] = original; }); };
    instrument('render', original => function (...args) {
      active = settled(this);
      const marker = active ? requested : '';
      if (document.documentElement.getAttribute('data-unity-chaos-probe') !== marker) document.documentElement.setAttribute('data-unity-chaos-probe', marker);
      if (active && !autoArmed && autoSeconds >= 5 && autoSeconds <= 120) {
        autoArmed = true;
        autoWarm = setTimeout(() => {
          if (!active) return;
          window.unityChaosProbe.begin();
          autoEnd = setTimeout(() => { window.unityChaosProbe.end(); window.unityChaosProbe.save(); }, autoSeconds * 1000);
        }, 5000);
      }
      if (active) { const now = performance.now(); if (recording && lastNative) sample('nativeInterval', now - lastNative); lastNative = now; }
      for (const key of ['chaosStars','chaosCoreEnergy']) {
        const obj = this[key]; if (!obj || obj.__chaosProbed) continue;
        const draw = obj.draw; obj.draw = function (...a) { if (chaosProbe.off('core-stars-off') || chaosProbe.off(key === 'chaosStars' ? 'stars-off' : 'core-off')) { count(key + 'Skipped'); return; } return measure(key, draw, this, a); }; obj.__chaosProbed = true;
        ownRestore.push(() => { obj.draw = draw; delete obj.__chaosProbed; });
      }
      return measure('nativeRender', original, this, args);
    });
    instrument('renderStructuralParticles', original => function (...args) { return measure('structuralSubmit', original, this, args); });
    instrument('drawVisibleStructuralParticles', original => function (...args) { if (chaosProbe.off('structural-draw-off')) { count('structuralDrawSkipped'); return; } return original.apply(this, args); });
    instrument('updateAnimatedPositionBuffer', original => function (...args) {
      if (chaosProbe.off('geometry-off')) { this.positionDirty = true; count('geometrySkipped'); return 0; }
      return measure('geometryUpdate', original, this, args);
    });
    // Diagnostic substitution only; original DOM getter is timed in every other mode.
    const canvas = particles.gl.canvas;
    let proto = canvas, descriptor;
    while (proto && !(descriptor = Object.getOwnPropertyDescriptor(proto, 'clientHeight'))) proto = Object.getPrototypeOf(proto);
    const prior = Object.getOwnPropertyDescriptor(canvas, 'clientHeight');
    let cachedHeight = descriptor.get.call(canvas);
    const observer = new ResizeObserver(() => { cachedHeight = descriptor.get.call(canvas); }); observer.observe(canvas);
    Object.defineProperty(canvas, 'clientHeight', { configurable: true, get() {
      const t = performance.now(); const value = chaosProbe.off('height-cache') ? cachedHeight : descriptor.get.call(canvas);
      sample('clientHeight', performance.now() - t); return value;
    } });
    ownRestore.push(() => { observer.disconnect(); if (prior) Object.defineProperty(canvas, 'clientHeight', prior); else delete canvas.clientHeight; });
    let released = false;
    const release = () => {
      if (released) return; released = true; ownRestore.reverse().forEach(fn => fn());
      if (system === particles) { system = null; active = false; document.documentElement.removeAttribute('data-unity-chaos-probe'); }
      if (currentRelease === release) currentRelease = null;
    };
    currentRelease = release;
    return release;
  },
};
