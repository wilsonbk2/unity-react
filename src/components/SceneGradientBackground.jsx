import { subscribePresentation } from '../presentation/preferences.js';
import { foundationAmbientGradient } from '../presentation/scenePalettes.js';

/*
 * SceneGradientBackground.jsx
 *
 * Phase 3 — Scene-based XMB gradient backgrounds.
 *
 * Receives the same story progress as the
 * structural particle and XMB wave renderers.
 *
 * Uses an independent lightweight WebGL2 canvas.
 */

import {
  useEffect,
  useRef,
} from "react";

import {
  createGradientRenderer,
} from "../webgl/background/gradientRenderer";

import {
  getSceneAtProgress,
  subscribeSceneGradients,
} from "../scenes/scenePresets";

import {
  getSceneGradient,
} from "../webgl/background/xmbGradientPresets";

const TRANSITION_DURATION = 1100;
const MAX_PIXEL_RATIO = 2;

export default function SceneGradientBackground({
  progress = 0,
}) {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);
  const progressRef = useRef(progress);

  progressRef.current = progress;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return undefined;

    let disposed = false;
    let contextLost = false;
    let frameId = 0;

    let renderer = null;

    const initialScene = getSceneAtProgress(
      progressRef.current
    );

    let currentSceneId = initialScene.id;

    let fromGradient = foundationAmbientGradient(getSceneGradient(currentSceneId), currentSceneId);

    let toGradient = { ...fromGradient };

    let transitionStart = 0;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const duration = reducedMotion
      ? 0
      : TRANSITION_DURATION;

    /*
     * CSS fallback if a WebGL context cannot
     * be created.
     */
    function updateFallback(gradient) {
      canvas.style.background =
        `linear-gradient(${gradient.angle}deg, ` +
        `${gradient.top}, ${gradient.bottom})`;
    }

    updateFallback(toGradient);

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });

    if (gl) {
      try {
        renderer = createGradientRenderer(gl);
      } catch (error) {
        console.error(
          "Gradient renderer initialization failed:",
          error
        );
      }
    }

    /*
     * Resize to match the story viewport.
     */
    function resize() {
      if (!gl) return false;

      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        MAX_PIXEL_RATIO
      );

      const width = Math.max(
        1,
        Math.round(canvas.clientWidth * pixelRatio)
      );

      const height = Math.max(
        1,
        Math.round(canvas.clientHeight * pixelRatio)
      );

      const changed =
        width !== canvas.width ||
        height !== canvas.height;

      if (changed) {
        canvas.width = width;
        canvas.height = height;
      }

      return changed;
    }

    function scheduleDraw() {
      if (
        disposed ||
        contextLost ||
        !renderer ||
        frameId !== 0 ||
        document.hidden
      ) {
        return;
      }

      frameId = requestAnimationFrame(draw);
    }

    /*
     * Draw during color transitions.
     * When the transition finishes, stop
     * requesting animation frames.
     */
    function draw(timestamp) {
      frameId = 0;

      if (
        disposed ||
        contextLost ||
        !renderer
      ) {
        return;
      }

      resize();

      const rawProgress =
        duration === 0
          ? 1
          : Math.max(
              0,
              Math.min(
                1,
                (timestamp - transitionStart) /
                  duration
              )
            );

      const eased =
        rawProgress * rawProgress *
        (3 - 2 * rawProgress);

      renderer.render(
        fromGradient,
        toGradient,
        eased
      );

      if (rawProgress < 1) {
        scheduleDraw();
      } else {
        fromGradient = { ...toGradient };
      }
    }

    /*
     * Reassign the current scene's gradient.
     *
     * This function is also called when the
     * future editor saves an override.
     */
    function setScene(sceneId) {
      const nextGradient = foundationAmbientGradient(getSceneGradient(sceneId), sceneId);

      const changed =
        sceneId !== currentSceneId ||
        JSON.stringify(nextGradient) !==
          JSON.stringify(toGradient);

      if (!changed) return;

      currentSceneId = sceneId;

      /*
       * Use the previous target as the starting
       * preset. One transition is maintained at
       * a time, without intermediate story states.
       */
      fromGradient = { ...toGradient };
      toGradient = { ...nextGradient };

      transitionStart = performance.now();

      updateFallback(toGradient);

      scheduleDraw();
    }

    controllerRef.current = {
      setScene,
    };

    /*
     * React to changes made through the
     * future gradient settings interface.
     */
    const unsubscribeTheme = subscribePresentation(() => { if(currentSceneId==='foundation'||currentSceneId==='etl'||currentSceneId==='database')setScene(currentSceneId); });
    const unsubscribe = subscribeSceneGradients(
      () => {
        const scene = getSceneAtProgress(
          progressRef.current
        );

        setScene(scene.id);
      }
    );

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleDraw)
        : null;

    observer?.observe(canvas);

    window.addEventListener(
      "resize",
      scheduleDraw
    );

    function handleVisibility() {
      if (!document.hidden) {
        scheduleDraw();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    function handleContextLost(event) {
      event.preventDefault();

      contextLost = true;

      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }

      renderer = null;
    }

    function handleContextRestored() {
      if (disposed || !gl) return;

      contextLost = false;

      try {
        renderer = createGradientRenderer(gl);
        scheduleDraw();
      } catch (error) {
        console.error(
          "Gradient context restoration failed:",
          error
        );
      }
    }

    canvas.addEventListener(
      "webglcontextlost",
      handleContextLost
    );

    canvas.addEventListener(
      "webglcontextrestored",
      handleContextRestored
    );

    transitionStart =
      performance.now() - duration;

    scheduleDraw();

    return () => {
      disposed = true;

      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      observer?.disconnect();
      unsubscribe();
      unsubscribeTheme();

      window.removeEventListener(
        "resize",
        scheduleDraw
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      canvas.removeEventListener(
        "webglcontextlost",
        handleContextLost
      );

      canvas.removeEventListener(
        "webglcontextrestored",
        handleContextRestored
      );

      if (!contextLost) {
        renderer?.destroy();
      }

      controllerRef.current = null;
    };
  }, []);

  /*
   * Keep gradient selection synchronized with
   * the actual scene progress.
   */
  useEffect(() => {
    const scene = getSceneAtProgress(progress);

    controllerRef.current?.setScene(
      scene.id
    );
  }, [progress]);

  return (
    <canvas
      ref={canvasRef}
      className="scene-gradient-background"
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "block",
        zIndex: 0,
        pointerEvents: "none",
        background:
          "linear-gradient(180deg, #050911, #14243B)",
      }}
    />
  );
}
