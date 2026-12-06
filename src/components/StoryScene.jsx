import { useSyncExternalStore } from 'react';
import { getBootPhase, subscribeBoot, bootChaosReady } from '../boot/experienceBoot.js';
import OpeningIdentity from './OpeningIdentity.jsx';

import { useEffect, useRef, useState } from "react";

import {
  useMotionValueEvent,
} from "motion/react";

import ConfigurableUnityParticles from "./ConfigurableUnityParticles";
import XMBFoundationLayer from "./XMBFoundationLayer";
import ChaosSupernovaScene from "./ChaosSupernovaScene";
import UnifiedUnityScene from "./UnifiedUnityScene";
import SceneGradientBackground from "./SceneGradientBackground";


function StoryScene({ progress }) {
  const bootPhase=useSyncExternalStore(subscribeBoot,()=>getBootPhase()+':'+document.documentElement.hasAttribute('data-boot-brand'));
  const brandReady=bootPhase.startsWith('entered')||bootPhase==='entering:true';
  /*
   * Convert Motion's progress into a normal React value.
   *
   * Both WebGL engines now receive the same
   * authoritative story progress.
   */
  // Shared renderer remains opt-in.
  // - ?unity3d=shared keeps the existing shared preview.
  // - ?unity6=concepts enables the Phase 6 Opening / Chaos concept pass.
  const sharedEnabled = typeof window !== "undefined" && (() => {
    const query = new URLSearchParams(window.location.search);
    return query.get("unity3d") === "shared" || query.get("unity6") === "concepts";
  })();
  const [sharedFailed, setSharedFailed] = useState(false);
  const chaosFrameRef = useRef({ time: 0, chaosReady: false });
  // Read-only signal from the native particle renderer: the shell is
  // revealed only when particles are nearly settled into the Chaos rim.
  const [chaosFormationReady, setChaosFormationReady] = useState(false);
  const [webglProgress, setWebglProgress] = useState(
    progress.get()
  );

  // One shared pointer-follow offset for the independent native canvases.
  // Opening only; their own WebGL shaders and the Foundation path are intact.
  const worldRef = useRef(null);
  const apexRef = useRef(null);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const openingParallaxActive = !sharedEnabled || webglProgress === 0; // Weight the existing shared offset continuously below.

  // Story-progress opacity made the optical shell appear before the
  // independently timed GPU particle morph had completed. Do not guess
  // a timer: reveal in response to the renderer's actual settled state.
  // The CSS layer handles a smooth fade; no particle system is modified.
  const chaosVisibility = chaosFormationReady ? 1 : 0;


  useEffect(() => {
    const world = worldRef.current;
    if (!world) return undefined;
    if (!openingParallaxActive || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      world.style.setProperty('--unity-parallax-x', '0px');
      world.style.setProperty('--unity-parallax-y', '0px');
      return undefined;
    }

    const point = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let frameId = 0;
    const handlePointer = (event) => {
      if (event.pointerType === 'touch') return;
      point.targetX = Math.max(-1, Math.min(1, event.clientX / window.innerWidth * 2 - 1));
      point.targetY = Math.max(-1, Math.min(1, 1 - event.clientY / window.innerHeight * 2));
    };
    const resetPointer = () => { point.targetX = 0; point.targetY = 0; };
    const tick = () => {
      point.x += (point.targetX - point.x) * 0.065;
      point.y += (point.targetY - point.y) * 0.065;
      const weight = chaosFrameRef.current.weights?.[0] ?? 1;
      if (apexRef.current) apexRef.current.style.opacity = String(weight);
      // Same small, smooth shift for both canvases; fade with the live handoff.
      world.style.setProperty('--unity-parallax-x', `${(point.x * 12 * weight).toFixed(2)}px`);
      world.style.setProperty('--unity-parallax-y', `${(-point.y * 9 * weight).toFixed(2)}px`);
      frameId = window.requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', handlePointer, { passive: true });
    window.addEventListener('blur', resetPointer);
    tick();
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', handlePointer);
      window.removeEventListener('blur', resetPointer);
      world.style.setProperty('--unity-parallax-x', '0px');
      world.style.setProperty('--unity-parallax-y', '0px');
    };
  }, [openingParallaxActive]);

  useMotionValueEvent(
    progress,
    "change",
    (latest) => {
      setWebglProgress(latest);
    }
  );




  return (
    <div ref={worldRef} className={`story-world${openingParallaxActive ? " opening-parallax-active" : ""}`}>
        <SceneGradientBackground progress={webglProgress} />
      {/* =====================================================
          ATMOSPHERIC ENVIRONMENT
         ===================================================== */}

      

      {/* =====================================================
          WEBGL SYSTEM WORLD

          Both renderers now share:
          - The same .story-world container
          - The same story progress
          - The same viewport dimensions
          - A predictable stacking relationship

          They retain independent WebGL2 contexts.
         ===================================================== */}

      {sharedEnabled && !sharedFailed ? (
        <UnifiedUnityScene
          progress={webglProgress}
          particleCount={20000}
          pointSize={4}
          pointerStrength={1.00}
          opacity={0.50}
          onFailure={() => setSharedFailed(true)}
          onChaosFormationReady={setChaosFormationReady}
          frameStateRef={chaosFrameRef}
        />
      ) : (
        <>
          <ConfigurableUnityParticles
            className="unity-webgl-scene"
            progress={webglProgress}
            particleCount={20000}
            pointSize={4}
            pointerStrength={1.00}
            opacity={0.50}
            onChaosFormationReady={setChaosFormationReady}
            frameStateRef={chaosFrameRef}
          />
          <XMBFoundationLayer progress={webglProgress} frameStateRef={chaosFrameRef} />
        </>
      )}

      {/* Opening-only procedural light at the particle/wave convergence point.
          This is a light layer, not a replacement for the 3D wave geometry.
          It shares the exact parallax variables already applied to both canvases. */}
      {openingParallaxActive && (
        <div ref={apexRef} className="unity-apex-energy" aria-hidden="true"
          style={{ opacity: reducedMotion ? Number(webglProgress === 0) : undefined }}>
          <span className="unity-apex-energy__aura" />
          <span className="unity-apex-energy__pulse" />
          <span className="unity-apex-energy__core" />
          <span className="unity-apex-energy__spark" />
        </div>
      )}


      {/* Chaos-only optical pass. Keep its bitmap hidden until the native
          particles finish forming, then let the optical shell fade in.
          The fade also reverses cleanly when leaving Chaos. */}
      <ChaosSupernovaScene onFrameReady={bootChaosReady} active={chaosVisibility > 0.002} visibility={chaosVisibility} frameStateRef={chaosFrameRef} />




      <OpeningIdentity active={webglProgress === 0 && brandReady} />



    </div>
  );
}

export default StoryScene;
