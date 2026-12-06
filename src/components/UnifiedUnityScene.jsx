/**
 * Opt-in shared XMB / structural particle canvas.
 * Reuses BOTH established WebGL engines and all existing settings subscriptions.
 * Legacy canvas components remain intact as a fallback in StoryScene.
 */
import { useEffect, useRef, useState } from 'react';
import { UnityRenderer } from '../webgl/renderer';
import { ParticleSystem } from '../webgl/particleSystem';
import { createUnityStoryTargets } from '../webgl/shapeTargets';
import { createXMBWave, createXMBSparkles } from '../webgl/xmb';
import { getSceneAtProgress } from '../scenes/scenePresets';
import {
  getSceneParticleAppearance,
  subscribeParticleAppearance,
} from '../webgl/particles/particleAppearance';
import {
  getSceneSpatialTransform,
  loadSceneSpatialConfig,
  subscribeSceneSpatialSettings,
} from '../webgl/spatial/sceneSpatialSettings';
import { SceneRuntime } from '../scene-runtime/SceneRuntime';
import { getSceneCompositionAtProgress } from '../scene-runtime/SceneComposer';
import { RenderCoordinator } from '../scene-runtime/RenderCoordinator';
import { createDelivery4Bridge, composeSpatial } from '../scene-runtime/Delivery4Bridge';
import { createFrameMonitor } from '../scene-runtime/FrameMonitor';
import { createXMBSurfaceGroup } from '../webgl/xmb/surfaceGroup.js';
import { sceneComposition as chaos } from '../scenes/ChaosScene';
import { sceneComposition as opening } from '../scenes/OpeningScene';
import { publishParticleFrame } from '../scene-runtime/particleFrame.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo));

// ParticleSystem applies the returned deltas to the editor's current transform.
const composeSpatialOffsets = (offsets) => ({
  ...offsets.particles,
  cameraDistance: (offsets.particles.cameraDistance || 0) + (offsets.camera.cameraDistance || 0),
});

export default function UnifiedUnityScene({
  progress = 0,
  particleCount = 20000,
  pointSize = 4,
  pointerStrength = 1,
  opacity = 0.50,
  onFailure,
  active = true,
  onFrameReady,
  onChaosFormationReady,
  frameStateRef,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const statsRef = useRef(null);
  const progressRef = useRef(progress);
  const onFailureRef = useRef(onFailure);
  const activeRef = useRef(active);
  const callbacksRef = useRef({ onFrameReady, onChaosFormationReady });
  const runtimeRef = useRef(null);
  const [capacity, setCapacity] = useState(() => {
    const requested = getSceneParticleAppearance(getSceneAtProgress(progress).id).particleCount;
    return requested > particleCount ? 50000 : particleCount;
  });
  useEffect(() => {
    progressRef.current = progress;
    onFailureRef.current = onFailure;
    activeRef.current = active;
    callbacksRef.current = { onFrameReady, onChaosFormationReady };
    if (active) runtimeRef.current?.start();
    else runtimeRef.current?.stop();
  }, [progress, onFailure, active, onFrameReady, onChaosFormationReady]);

  useEffect(() => {
    function updateCapacity() {
      const requested = getSceneParticleAppearance(
        getSceneAtProgress(progressRef.current).id,
      ).particleCount;
      setCapacity((previous) => requested > previous ? 50000 : previous);
    }
    updateCapacity();
    return subscribeParticleAppearance(updateCapacity);
  }, [progress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    let disposed = false;
    let contextLost = false;
    let renderer = null;
    let particles = null;
    let wave = null;
    let sparkles = null;
    const surfaceGroups = new Map();
    let reportedChaosReady = null;
    let coordinator = null;
    let clock = null;
    let spatialUnsubscribe = null;
    let observer = null;
    // Explicit experimental URL flag; default remains byte-for-byte D3 behavior.
    const query = new URLSearchParams(window.location.search);
    const choreographyEnabled = query.get('unity4') === 'preview';
    // Visual parity is the default: identical wave blending/order to the legacy canvas.
    // Explicit opt-in preserves the experimental cross-surface depth compositor.
    const depthMode = query.get('unitydepth') === 'experimental';
    const showStats = query.get('unity5') === 'stats';
    const frameMonitor = showStats ? createFrameMonitor(statsRef.current) : null;
    let choreography = null;
    let waveBase = null;
    let waveMotionOffsets = null;

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const getPixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);

    function fail(error) {
      if (disposed) return;
      console.error('Unified Unity 3D initialization/render failed. Restoring legacy layers:', error);
      clock?.stop();
      onFailureRef.current?.(error);
    }

    function updateSize() {
      if (disposed || !renderer || !particles) return;
      const bounds = container.getBoundingClientRect();
      const w = Math.max(1, bounds.width);
      const h = Math.max(1, bounds.height);
      const dpr = getPixelRatio();
      const width = Math.round(w * dpr);
      const height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        renderer.resize(w, h, dpr);
      }
      particles.setAspect(w / h);
      particles.setPixelRatio(dpr);
    }

    function updatePointer(event) {
      const bounds = container.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      pointer.targetX = (event.clientX - bounds.left) * 2 / bounds.width - 1;
      pointer.targetY = 1 - (event.clientY - bounds.top) * 2 / bounds.height;
    }
    function leavePointer() {
      pointer.targetX *= 0.35;
      pointer.targetY *= 0.35;
    }

    let lastWaveScene = null;
    function applyWaveSpatial(sceneId = getSceneAtProgress(progressRef.current).id) {
      if (!wave || contextLost) return;
      lastWaveScene = sceneId;
      const config = loadSceneSpatialConfig();
      if (config.scenes?.[sceneId]?.wave) {
        wave.setTransform(getSceneSpatialTransform(sceneId, 'wave', config));
      } else {
        wave.resetTransform?.();
      }
      // Take a snapshot of the editor state; animation offsets are never saved.
      waveBase = wave.getTransform();
      if (waveMotionOffsets) wave.setTransform(composeSpatial(
        waveBase, waveMotionOffsets.wave, waveMotionOffsets.camera,
      ));
    }

    function release() {
      clock?.stop();
      frameMonitor?.reset();
      choreography?.stop();
      choreography = null;
      waveMotionOffsets = null;
      spatialUnsubscribe?.();
      spatialUnsubscribe = null;
      sparkles?.destroy?.();
      wave?.destroy?.();
      surfaceGroups.forEach(group => group.destroy());
      surfaceGroups.clear();
      runtimeRef.current = null;
      // Even during context loss, remove particle event listeners and
      // settings subscriptions; WebGL delete calls are safe no-ops then.
      particles?.destroy?.();
      renderer?.destroy();
      renderer = null;
      particles = null;
      wave = null;
      sparkles = null;
      coordinator = null;
      clock = null;
    }

    function initialize() {
      try {
        window.XMB_WAVE_ONLY = true;
        renderer = new UnityRenderer(canvas, {
          alpha: true,
          antialias: true,
          depth: true,
          premultipliedAlpha: false,
          powerPreference: 'high-performance',
        });
        const gl = renderer.gl;
        gl.getExtension('OES_texture_float_linear');
        particles = new ParticleSystem(renderer, {
          particleCount: capacity,
          pointSize,
          pointerStrength,
          opacity,
          pixelRatio: getPixelRatio(),
        });
        particles.setStageTargets(createUnityStoryTargets(capacity));
        wave = createXMBWave(gl, canvas);
        sparkles = createXMBSparkles(gl, canvas);
        applyWaveSpatial();
        // Settings events are Event objects, not scene IDs.
        spatialUnsubscribe = subscribeSceneSpatialSettings(() => applyWaveSpatial());
        surfaceGroups.set(opening.id, createXMBSurfaceGroup(gl, canvas, opening));
        coordinator = new RenderCoordinator(renderer, { wave, sparkles, particles, surfaceGroups }, { depthMode });
        const attributes = gl.getContextAttributes();
        console.info('[Unity shared] wave:', depthMode ? 'experimental depth' : 'legacy-parity',
          '| antialias:', Boolean(attributes?.antialias), '| samples:', gl.getParameter(gl.SAMPLES));
        choreography = choreographyEnabled ? createDelivery4Bridge({ reducedMotion }) : null;
        updateSize();
        clock = new SceneRuntime(({ time }) => {
          try {
            frameMonitor?.record(performance.now());
            pointer.x += (pointer.targetX - pointer.x) * (reducedMotion ? 0.04 : 0.08);
            pointer.y += (pointer.targetY - pointer.y) * (reducedMotion ? 0.04 : 0.08);
            const progressValue = clamp(progressRef.current, 0, 1);
            const composition = getSceneCompositionAtProgress(progressValue);
            if (progressValue > 0.00001 && progressValue <= 0.12 && !surfaceGroups.has('chaos')) {
              surfaceGroups.set('chaos', createXMBSurfaceGroup(gl, canvas, chaos));
            }
            if (composition.id !== 'foundation' && composition.surfaces.length && !surfaceGroups.has(composition.id)) {
              surfaceGroups.set(composition.id, createXMBSurfaceGroup(gl, canvas, composition));
            }
            if (composition.id !== lastWaveScene) applyWaveSpatial(composition.id);
            if (choreography) {
              const frame = choreography.tick(composition.id, time);
              const offsets = frame.offsets;
              particles.setChoreographyOffsets(composeSpatialOffsets(offsets));
              waveMotionOffsets = offsets;
              if (wave && waveBase) wave.setTransform(composeSpatial(
                waveBase, offsets.wave, offsets.camera,
              ));
            }
            particles.setPointer(pointer.x, pointer.y);
            particles.setProgress(progressValue);
            particles.setTime(reducedMotion ? 0 : time);
            if (reducedMotion) particles.settleTransitions();
            const pointerEnergy = 1 - Math.min(1, Math.hypot(pointer.x, pointer.y) / Math.SQRT2);
            particles.setEnergy(clamp(
              0.45 + Math.sin(progressValue * Math.PI * 8) * 0.18 + pointerEnergy * 0.24 +
                (waveMotionOffsets?.atmosphere?.intensity || 0),
              0, 1,
            ));
            coordinator.render({ progress: progressValue, time, composition, surfaceTransform: wave.getTransform() });
            const ready = publishParticleFrame(particles.state, progressValue, frameStateRef);
            if (ready !== reportedChaosReady) {
              reportedChaosReady = ready;
              callbacksRef.current.onChaosFormationReady?.(ready);
            }
            callbacksRef.current.onFrameReady?.();
          } catch (error) {
            fail(error);
          }
        }, { reducedMotion });
        runtimeRef.current = clock;
        if (activeRef.current) clock.start();
      } catch (error) {
        release();
        fail(error);
      }
    }

    function lost(event) {
      event.preventDefault();
      contextLost = true;
      // Release subscriptions/handles while GL is lost. Deleting old handles
      // after restoration can raise INVALID_OPERATION on the new generation.
      release();
    }
    function restored() {
      if (disposed) return;
      // Old GPU objects are invalid after restoration. Rebuild all resources.
      release();
      contextLost = false;
      initialize();
    }

    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    container.addEventListener('pointermove', updatePointer, { passive: true });
    container.addEventListener('pointerleave', leavePointer, { passive: true });
    window.addEventListener('pointermove', updatePointer, { passive: true });
    observer = new ResizeObserver(updateSize);
    observer.observe(container);
    initialize();

    return () => {
      disposed = true;
      observer?.disconnect();
      container.removeEventListener('pointermove', updatePointer);
      container.removeEventListener('pointerleave', leavePointer);
      window.removeEventListener('pointermove', updatePointer);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      release();
    };
  }, [capacity, opacity, pointSize, pointerStrength, frameStateRef]);

  return (
    <div ref={containerRef} className="unity-webgl-scene" aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
        overflow: 'hidden', pointerEvents: 'auto', contain: 'strict' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%', touchAction: 'pan-y' }} />
      <div ref={statsRef} aria-hidden="true" style={{
        display: typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('unity5') === 'stats' ? 'block' : 'none',
        position: 'absolute', left: 12, top: 12, zIndex: 20,
        padding: '5px 9px', background: 'rgba(0,0,0,0.72)', color: '#e1ecfa',
        borderRadius: 6, font: '12px/1.4 monospace', pointerEvents: 'none',
      }}>FPS: sampling…</div>
    </div>
  );
}
