import { chaosProbe } from '../diagnostics/chaosProbe.js';
import { advanceBoot, bootTask, bootFailure, getBootPhase, bootGraphicsFallback, isChapterRestoration } from '../boot/experienceBoot.js';
import { renderPixelRatio, getPresentation, subscribePresentation } from '../presentation/preferences.js';
import {
  useEffect,
  useRef,
} from "react";

import { UnityRenderer } from "../webgl/renderer";
import { ParticleSystem } from "../webgl/particleSystem";
import { getSceneAtProgress } from '../scenes/scenePresets.js';
import { publishParticleFrame } from '../scene-runtime/particleFrame.js';

import {
  createUnityStoryTargets,
} from "../webgl/shapeTargets";

import { attachChaosGpuMotion } from '../webgl/chaos/chaosGpuPrototype.js';

export default function UnityWebGLScene({
  progress = 0,
  particleCount = 18000,
  pointSize = 2.0,
  pointerStrength = 0.75,
  opacity = 0.92,
  className = "",
  active = true,
  onFrameReady,
  onChaosFormationReady,
  frameStateRef,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const progressRef = useRef(progress);
  const activeRef = useRef(active);
  const readyRef = useRef(onFrameReady);
  const chaosFormationRef = useRef(onChaosFormationReady);
  const setRenderingActiveRef = useRef(null);
  useEffect(() => {
    activeRef.current = active;
    readyRef.current = onFrameReady;
    chaosFormationRef.current = onChaosFormationReady;
  }, [active, onFrameReady, onChaosFormationReady]);

  useEffect(() => {
    progressRef.current = clamp(
      progress,
      0,
      1,
    );
  }, [progress]);

  useEffect(() => {
    const container =
      containerRef.current;

    const canvas =
      canvasRef.current;

    if (!container || !canvas) {
      return undefined;
    }

    let renderer = null;
    let particles = null;
    let releaseChaosProbe = () => {};
    let releaseChaosGpu;
    let recoveringChaos = false, recoveredToCpu = false, recoverySeeds = null;

    let animationFrame = 0;
    let destroyed = false;
    let reportedChaosFormationReady = null;
    let bootFence=null, bootFrameReady=false, sceneStart=null;

    let width = 1;
    let height = 1;
    let dpr = 1;

    const pointer = {
      currentX: 0,
      currentY: 0,
      targetX: 0,
      targetY: 0,
    };

    const reducedMotion =
      window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

    const getPixelRatio = () =>
      renderPixelRatio(progressRef.current === .12 || (frameStateRef?.current.motion?.weights?.[2] || 0) > .001 ? 'foundation' : 'other');

    const resize = () => {
      if (destroyed) {
        return;
      }

      const rect =
        container.getBoundingClientRect();

      width = Math.max(
        1,
        rect.width,
      );

      height = Math.max(
        1,
        rect.height,
      );

      dpr = getPixelRatio();

      renderer?.resize(
        width,
        height,
        dpr,
      );

      particles?.setAspect(
        width / Math.max(height, 1),
      );

      particles?.setPixelRatio(
        dpr,
      );
    };

    const handlePointerMove = (
      event,
    ) => {
      const rect =
        container.getBoundingClientRect();

      if (
        rect.width <= 0 ||
        rect.height <= 0
      ) {
        return;
      }

      particles?.setETLPointerActive(event.clientX>=rect.left && event.clientX<=rect.right && event.clientY>=rect.top && event.clientY<=rect.bottom);
      const x =
        (event.clientX - rect.left) /
        rect.width;

      const y =
        (event.clientY - rect.top) /
        rect.height;

      pointer.targetX =
        x * 2 - 1;

      pointer.targetY =
        -(y * 2 - 1);
    };

    const handlePointerLeave = () => {
      particles?.setETLPointerActive(false);
      pointer.targetX *= 0.35;
      pointer.targetY *= 0.35;
    };

    const resetETLPointer = () => particles?.setETLPointerActive(false);
    window.addEventListener("blur",resetETLPointer);
    document.documentElement.addEventListener("pointerleave",resetETLPointer);

    const observer =
      new ResizeObserver(resize);

    const handleWindowPointerMove =
      (event) => {
        handlePointerMove(event);
      };

    container.addEventListener(
      "pointermove",
      handlePointerMove,
      {
        passive: true,
      },
    );

    container.addEventListener(
      "pointerleave",
      handlePointerLeave,
      {
        passive: true,
      },
    );

    window.addEventListener(
      "pointermove",
      handleWindowPointerMove,
      {
        passive: true,
      },
    );

    observer.observe(container);
    function releaseNative() {
      if (bootFence) renderer?.gl.deleteSync(bootFence);
      bootFence = null;
      releaseChaosProbe();
      releaseChaosGpu?.();
      releaseChaosGpu = undefined;
      particles?.destroy();
      renderer?.destroy();
      particles = renderer = null;
    }

    function bootContextLost(event) {
      if (getBootPhase() !== 'entered' || getSceneAtProgress(progressRef.current).id !== 'chaos') {
        bootFailure('The graphics context was interrupted. Retry or continue without 3D.', true);
        return;
      }
      // Recovery is scoped to a loss in the normal Chaos chapter. Release
      // the old generation while lost; no old GL handle reaches restoration.
      event.preventDefault();
      recoveringChaos = recoveredToCpu = true;
      recoverySeeds = particles?.state.seedData ?? null;
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      releaseNative();
      canvas.dataset.chaosMotion = 'context-lost';
    }

    function restoreChaosContext() {
      if (destroyed || !recoveringChaos) return;
      try {
        initializeNative();
        recoveringChaos = false;
        recoverySeeds = null;
        scheduleFrame();
      } catch (error) {
        releaseNative();
        recoverySeeds = null;
        canvas.dataset.chaosMotion = 'recovery-failed';
        console.error('Unable to restore Chaos particle context:', error);
      }
    }

    canvas.addEventListener('webglcontextlost', bootContextLost);
    canvas.addEventListener('webglcontextrestored', restoreChaosContext);

    function initializeNative() {
      renderer = new UnityRenderer(
        canvas,
        {
          alpha: true,
          antialias: false,
          powerPreference:
            "high-performance",
        },
      );

      particles =
        new ParticleSystem(
          renderer,
          {
            particleCount,
            pointSize,
            opacity,
            pixelRatio: dpr,
            pointerStrength,
          },
        );

      if (recoverySeeds) {
        particles.state.seedData.set(recoverySeeds);
        renderer.updateBuffer(particles.buffers.seed, recoverySeeds, renderer.gl.STATIC_DRAW);
      }
      releaseChaosGpu = attachChaosGpuMotion(particles, { recovered: recoveredToCpu });
      releaseChaosProbe = import.meta.env.DEV ? chaosProbe.attach(particles) : () => {};

      const stageTargets =
        createUnityStoryTargets(
          particleCount,
        );

      particles.setStageTargets(
        stageTargets,
      );

      // Restore current time and saved seeds, then settle to the current
      // target rather than replaying the loader or an interrupted morph.
      if (recoveredToCpu) {
        particles.setTime(reducedMotion || sceneStart === null ? 0 : (performance.now() - sceneStart) / 1000);
      }
      particles.setProgress(progressRef.current);
      if (recoveredToCpu || isChapterRestoration()) particles.settleTransitions();
      resize();
    }

    try {
      initializeNative();
    } catch (error) {
      releaseNative();
      bootFailure("The native particle renderer could not initialize. Retry or continue without 3D.",true);
      console.error(
        "Unable to initialize Unity WebGL scene:",
        error,
      );

      return () => {
        destroyed = true;

        canvas.removeEventListener('webglcontextlost',bootContextLost);
        canvas.removeEventListener('webglcontextrestored', restoreChaosContext);
        observer.disconnect();
        window.removeEventListener("blur",resetETLPointer);
        document.documentElement.removeEventListener("pointerleave",resetETLPointer);

        container.removeEventListener(
          "pointermove",
          handlePointerMove,
        );

        container.removeEventListener(
          "pointerleave",
          handlePointerLeave,
        );

        window.removeEventListener(
          "pointermove",
          handleWindowPointerMove,
        );
      };
    }



    const animate = (
      currentTime,
    ) => {
      animationFrame = 0;
      if (destroyed || recoveringChaos || !particles || !activeRef.current || document.hidden || bootGraphicsFallback()) {
        return;
      }

      if (getPixelRatio() !== dpr) resize();
      const boot=advanceBoot(currentTime);
      // Preserve the native elapsed-wall-clock motion after entry; only move
      // its origin so waiting at the loader never advances chapter choreography.
      if(sceneStart===null&&['restoring','entering','entered'].includes(getBootPhase()))sceneStart=currentTime;
      const elapsed=sceneStart===null?0:(currentTime-sceneStart)/1000;
      particles.bootEntrance=boot;

      pointer.currentX = damp(
        pointer.currentX,
        pointer.targetX,
        reducedMotion ? 0.04 : 0.08,
      );

      pointer.currentY = damp(
        pointer.currentY,
        pointer.targetY,
        reducedMotion ? 0.04 : 0.08,
      );

      particles.setPointer(
        pointer.currentX,
        pointer.currentY,
      );

      particles.setProgress(
        progressRef.current,
      );

      particles.setTime(
        reducedMotion
          ? 0
          : elapsed,
      );

      if (reducedMotion) particles.settleTransitions();

      particles.setEnergy(
        calculateEnergy(
          progressRef.current,
          pointer.currentX,
          pointer.currentY,
        ),
      );

      renderer.clear();

      try {
        particles.render();
        if(!bootFrameReady){
          const gl=renderer.gl;
          if(!bootFence){
            if(gl.getError()!==gl.NO_ERROR)throw new Error('Native first frame failed');
            bootFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
          }else if([gl.ALREADY_SIGNALED,gl.CONDITION_SATISFIED].includes(gl.clientWaitSync(bootFence,0,0))){
            gl.deleteSync(bootFence);bootFence=null;bootFrameReady=true;
            document.documentElement.setAttribute('data-boot-native','');bootTask('particles');
          }
        }
      }catch(error){bootFailure('The particle scene could not render. Retry or continue without 3D.',true);console.error(error);return;}

      // Observation only: this never writes to particle buffers, presets,
      // transitions, or the shared shader. It reports when the already-
      // running Opening/Foundation -> Chaos morph has nearly reached its
      // destination, so the independent optical shell can fade in AFTER it.
      const chaosFormationReady = publishParticleFrame(particles.state, progressRef.current, frameStateRef);
      if (chaosFormationReady !== reportedChaosFormationReady) {
        reportedChaosFormationReady = chaosFormationReady;
        chaosFormationRef.current?.(chaosFormationReady);
      }

      readyRef.current?.();
      scheduleFrame();
    };

    function scheduleFrame() {
      if (!destroyed && !recoveringChaos && particles && activeRef.current && !document.hidden && !animationFrame) {
        animationFrame = requestAnimationFrame(animate);
      }
    }

    function updateRenderingActive() {
      if (!activeRef.current || document.hidden) {
        if (animationFrame) cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else {
        scheduleFrame();
      }
    }

    let quality = getPresentation().resolvedQuality;
    const unquality = subscribePresentation(() => {
      const next = getPresentation().resolvedQuality;
      if(next !== quality){ quality=next;resize(); }
    });
    setRenderingActiveRef.current = updateRenderingActive;
    document.addEventListener('visibilitychange', updateRenderingActive);
    scheduleFrame();

    return () => {
      destroyed = true;
      unquality();

      cancelAnimationFrame(animationFrame);
      document.removeEventListener('visibilitychange', updateRenderingActive);
      setRenderingActiveRef.current = null;

      canvas.removeEventListener('webglcontextlost',bootContextLost);
      observer.disconnect();
      window.removeEventListener("blur",resetETLPointer);
      document.documentElement.removeEventListener("pointerleave",resetETLPointer);

      container.removeEventListener(
        "pointermove",
        handlePointerMove,
      );

      container.removeEventListener(
        "pointerleave",
        handlePointerLeave,
      );

      window.removeEventListener(
        "pointermove",
        handleWindowPointerMove,
      );

      canvas.removeEventListener('webglcontextrestored', restoreChaosContext);
      releaseNative();
    };
  }, [
    particleCount,
    pointSize,
    pointerStrength,
    opacity,
    frameStateRef,
  ]);

  useEffect(() => {
    setRenderingActiveRef.current?.();
  }, [active]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: "auto",
        contain: "strict",
      }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          touchAction: "pan-y",
        }}
      />
    </div>
  );
}

function clamp(
  value,
  min,
  max,
) {
  const numeric =
    Number.isFinite(value)
      ? value
      : min;

  return Math.max(
    min,
    Math.min(max, numeric),
  );
}

function damp(
  current,
  target,
  amount,
) {
  return (
    current +
    (target - current) *
      amount
  );
}

function calculateEnergy(
  progress,
  pointerX,
  pointerY,
) {
  const pointerDistance =
    Math.sqrt(
      pointerX * pointerX +
        pointerY * pointerY,
    );

  const pointerEnergy =
    1 -
    Math.min(
      1,
      pointerDistance / 1.4142,
    );

  const storyEnergy =
    0.45 +
    Math.sin(
      progress *
        Math.PI *
        8,
    ) *
      0.18;

  return clamp(
    storyEnergy +
      pointerEnergy * 0.24,
    0,
    1,
  );
}
