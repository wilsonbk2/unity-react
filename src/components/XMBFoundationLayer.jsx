import { bootTask, bootFailure, getBootPhase, bootReveal, bootGraphicsFallback, getBootChapter, isChapterRestoration } from '../boot/experienceBoot.js';
import { renderPixelRatio, subscribePresentation } from '../presentation/preferences.js';
import { SCENE_REGISTRY, getSceneAtProgress } from '../scenes/sceneRegistry.js';
import { SecondaryMotion } from '../scene-runtime/secondaryMotion.js';
/** Native composition host. Foundation retains its original instance and draw.
 * Opening surface instances are authored in OpeningScene and use the same XMB
 * spline engine. Chaos intentionally has no XMB draw; its particles stay native.
 */
import { createJourneyWaveTimeline } from '../webgl/xmb/journeyWaveTimeline.js';
import { getSceneCompositionAtProgress } from '../scene-runtime/SceneComposer.js';
import { SCULPTURES } from '../scenes/sculptureCatalog.js';
import { useEffect, useRef } from 'react';
import { createXMBWave, createXMBSparkles } from '../webgl/xmb';
import { createXMBSurfaceGroup } from '../webgl/xmb/surfaceGroup.js';
import { sceneComposition as opening } from '../scenes/OpeningScene';
import { subscribeWaveAppearance } from '../webgl/xmb/waveAppearance.js';
import { subscribeWaveMorph } from '../webgl/xmb/waveMorphSettings.js';
import { subscribeXMBLivingMotion } from '../webgl/xmb/waveLivingSettings.js';
import { openingWavePose } from '../scenes/openingArt.js';
import {
  loadSceneSpatialConfig, getSceneSpatialTransform,
  subscribeSceneSpatialSettings,
} from '../webgl/spatial/sceneSpatialSettings';

const ease = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export default function XMBFoundationLayer({ progress = 0, frameStateRef }) {
  const canvasRef = useRef(null);
  const progressRef = useRef(progress);
  useEffect(() => { progressRef.current = progress; }, [progress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: false, antialias: true,
      depth: false, powerPreference: 'high-performance',
    });
    if (!gl) { bootFailure('XMB surfaces require WebGL2. Retry or continue without 3D.',true); return undefined; }
    window.XMB_WAVE_ONLY = true;
    gl.getExtension('OES_texture_float_linear');

    let disposed = false, contextLost = false, failed = false;
    let bootFence=null,bootFrameReady=false;
    let raf = 0, previousTime = 0, waveTime = 0, ecosystemTime = 0;
    let sparkleTime = Math.random() * 1000;
    let staticRendered = false, resizeDirty = true, transparentCleared = false;
    let foundationWave = null, sparkles = null, openingSurfaces = null;
    const journeyTimeline = createJourneyWaveTimeline();
    const secondary = new SecondaryMotion(getBootChapter().id);
    const sculptureGroups = new Map();
    let compact = false, lastProgress = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function applySpatialSettings() {
      if (disposed || contextLost || !foundationWave) return;
      const config = loadSceneSpatialConfig();
      if (config.scenes?.foundation?.wave) {
        foundationWave.setTransform(getSceneSpatialTransform('foundation', 'wave', config));
      } else foundationWave.resetTransform?.();
      staticRendered = false;
    }

    function updateSize() {
      const inChaos = progressRef.current >= 0.038 && progressRef.current <= 0.079;
      const inSculpture = progressRef.current >= 0.20;
      const pixelCap = inChaos || inSculpture ? Math.sqrt((inChaos ? 1440000 : 1800000) / Math.max(1, canvas.clientWidth * canvas.clientHeight)) : 2;
      const protectedWave = progressRef.current === .12 || (frameStateRef?.current.motion?.weights?.[2] || 0) > .001;
      const dpr = Math.min(renderPixelRatio(protectedWave ? 'foundation' : 'home'), inChaos ? 1.25 : inSculpture ? 1.5 : 2, pixelCap);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      compact = canvas.clientWidth / Math.max(1, canvas.clientHeight) < 0.86;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width; canvas.height = height; resizeDirty = true;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function destroyLayers() {
      // Destroy also releases subscriptions while a GL context is lost.
      sparkles?.destroy?.(); openingSurfaces?.destroy(); foundationWave?.destroy?.();
      sculptureGroups.forEach(group => group.destroy()); sculptureGroups.clear();
      sparkles = null; openingSurfaces = null; foundationWave = null;
    }

    function initialize() {
      try {
        foundationWave = createXMBWave(gl, canvas);
        openingSurfaces = createXMBSurfaceGroup(gl, canvas, opening);
        try { sparkles = createXMBSparkles(gl, canvas); }
        catch (error) { console.warn('XMB atmosphere unavailable', error); }
        applySpatialSettings();
        failed = false; staticRendered = false; transparentCleared = false;
      } catch (error) {
        console.error('Native XMB initialization failed:', error);
        destroyLayers(); failed = true;bootFailure('The XMB surface renderer could not initialize. Retry or continue without 3D.',true);
      }
    }

    function renderFrame(timestamp) {
      if (disposed || bootGraphicsFallback()) return;
      const delta = previousTime ? Math.min(0.05, Math.max(0, (timestamp - previousTime) / 1000)) : 0;
      previousTime = timestamp;
      // Optical fading must not pause the authored wave phase.
      if (!reducedMotion && !document.hidden && ['restoring','entering','entered'].includes(getBootPhase())) {
        waveTime += delta; sparkleTime += delta;
        // The retained Ecosystem wave has its own slower phase on this same RAF.
        // It keeps advancing across chapter/theme updates, without changing others.
        ecosystemTime += delta * .22;
      }
      const targetProgress = Number.isFinite(progressRef.current) ? progressRef.current : 0;
      const motion = frameStateRef?.current.motion;
      const destination = getSceneAtProgress(targetProgress);
      const nativeHandoff = motion ? secondary.update(destination.id,
        motion.weights[SCENE_REGISTRY.findIndex(scene => scene.id === destination.id)], delta, reducedMotion) : null;
      const p = isChapterRestoration()&&getBootPhase()!=='entered'?destination.progress:nativeHandoff ? SCENE_REGISTRY.find(scene => scene.id === nativeHandoff.scene).progress
        : journeyTimeline.update(targetProgress, timestamp / 1000, reducedMotion);
      if (p !== lastProgress) { staticRendered = false; lastProgress = p; }
      // Preserve the published native layer's activation and opacity curves.
      const chapterHandoff = p >= 0 && p <= 0.166;
      const homeWeight = chapterHandoff ? 1 - ease(p / 0.038) : 0;
      const foundationWeight = chapterHandoff
        ? ease((p - 0.079) / 0.041) * (1 - ease((p - 0.124) / 0.040)) : 0;
      const composition = p >= 0.20 ? getSceneCompositionAtProgress(p) : null;
      const sculptureActive = composition && composition.surfaces.length > 0 && SCULPTURES[composition.id];
      const chapterWeight = sculptureActive ? 1 : Math.max(0, homeWeight, foundationWeight);
      canvas.style.transition = nativeHandoff || chapterHandoff ? 'none' : 'opacity 450ms ease';
      const openingGate=homeWeight>0&&getBootPhase()!=='entered'?ease((bootReveal()-.70)/.30):1;
      if(openingGate>0)document.documentElement.setAttribute('data-boot-waves','');
      canvas.style.opacity = String(chapterWeight * (nativeHandoff?.opacity ?? 1)*openingGate);
      // Clear hidden frames too: no retained wave pixels at the Chaos anchor.
      if (chapterWeight <= 0.001 && !transparentCleared && !contextLost && !failed) {
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        transparentCleared = true;
      }
      if (chapterWeight * (nativeHandoff?.opacity ?? 1) > 0.001 && !document.hidden && !contextLost && !failed && foundationWave) {
        updateSize();
        if (!reducedMotion || !staticRendered || resizeDirty) {
          try {
            transparentCleared = false;
            gl.disable(gl.DEPTH_TEST);
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
            if (homeWeight > 0.001) {
              openingSurfaces.render(waveTime, openingWavePose(compact), sparkles, sparkleTime);
            }
            if (foundationWeight > 0.001) {
              foundationWave.render(waveTime);
              if (foundationWeight >= 0.999 && sparkles) {
                sparkles.render(sparkleTime, foundationWave.getTransform());
              }
            }
            if (sculptureActive) {
              if (!sculptureGroups.has(composition.id)) sculptureGroups.set(composition.id, createXMBSurfaceGroup(gl, canvas, composition));
              const pose = getSceneSpatialTransform(composition.id, 'wave');
              const ecosystem = composition.id === 'ecosystem';
              const wavePose = ecosystem ? { ...pose,
                positionX: pose.positionX - .18,
                positionY: pose.positionY - .32,
                rotationX: pose.rotationX + 7,
                rotationY: pose.rotationY - 11,
                cameraDistance: pose.cameraDistance + .18,
                rotationZ: -3,
                scaleZ: pose.scaleZ * 1.12,
                perspectiveStrength: Math.min(.35, (pose.perspectiveStrength || 0) + .06),
              } : pose;
              sculptureGroups.get(composition.id).render(ecosystem ? ecosystemTime : waveTime,
                wavePose, null, waveTime, { reducedMotion });
            }
            staticRendered = true; resizeDirty = false;
            if(!bootFrameReady&&!bootFence){if(gl.getError()!==gl.NO_ERROR)throw new Error('XMB first frame failed');bootFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}
          } catch (error) {
            console.error('Native XMB scene rendering failed:', error);
            failed = true; canvas.style.opacity = '0';bootFailure('The XMB scene could not render. Retry or continue without 3D.',true);
          }
        }
      }
      if(chapterWeight<=.001&&!bootFrameReady&&!bootFence&&!contextLost&&!failed){
        gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
        if(gl.getError()===gl.NO_ERROR){bootFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}
        else bootFailure('The scene surface could not prepare. Please retry.',true);
      }
      if(bootFence&&[gl.ALREADY_SIGNALED,gl.CONDITION_SATISFIED].includes(gl.clientWaitSync(bootFence,0,0))){gl.deleteSync(bootFence);bootFence=null;bootFrameReady=true;bootTask('xmb');}
      raf = requestAnimationFrame(renderFrame);
    }

    function lost(event) {
      event.preventDefault(); contextLost = true;bootFailure('The XMB graphics context was interrupted. Retry or continue without 3D.',true);
      destroyLayers(); staticRendered = false;
    }
    function restored() {
      if (disposed) return;
      contextLost = false; failed = false;
      gl.getExtension('OES_texture_float_linear'); initialize();
    }
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    const unsubscribe = subscribeSceneSpatialSettings(applySpatialSettings);
    const invalidate = () => { staticRendered = false; };
    const visualUnsubscribes = [subscribePresentation(invalidate), subscribeWaveAppearance(invalidate), subscribeWaveMorph(invalidate), subscribeXMBLivingMotion(invalidate)];
    initialize(); raf = requestAnimationFrame(renderFrame);
    return () => {
      disposed = true;if(bootFence)gl.deleteSync(bootFence); cancelAnimationFrame(raf); unsubscribe(); visualUnsubscribes.forEach(fn => fn());
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      destroyLayers();
    };
  }, [frameStateRef]);

  return <canvas ref={canvasRef} className="xmb-foundation-layer" aria-hidden="true"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
      display: 'block', pointerEvents: 'none', zIndex: 1, opacity: 0,
      transition: 'opacity 450ms ease', background: 'transparent' }} />;
}
