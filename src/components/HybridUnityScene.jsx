/**
 * Phase 6 Delivery 1 — hybrid renderer preview.
 * Two stable renderer instances: never remount on scene navigation.
 * The incoming renderer signals a completed frame before crossfade begins.
 * The idle renderer stops its particle animation loop after handoff.
 * Foundation's original XMB/particles/dust and compositing are untouched.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import ConfigurableUnityParticles from './ConfigurableUnityParticles';
import XMBFoundationLayer from './XMBFoundationLayer';
import UnifiedUnityScene from './UnifiedUnityScene';
import {
  HYBRID_FADE_MS,
  HYBRID_MODES,
  hybridRendererForProgress,
} from '../scene-runtime/hybridRendererPolicy.js';

const COMMON = Object.freeze({
  particleCount: 20000,
  pointSize: 4,
  pointerStrength: 1,
  opacity: 0.50,
});
const bothActive = () => ({ legacy: true, shared: true });
const onlyActive = (name) => ({
  legacy: name === HYBRID_MODES.LEGACY,
  shared: name === HYBRID_MODES.SHARED,
});

export default function HybridUnityScene({ progress = 0 }) {
  const intended = hybridRendererForProgress(progress);
  const [visible, setVisible] = useState(intended);
  const [active, setActive] = useState(() => onlyActive(intended));
  const [sharedFailed, setSharedFailed] = useState(false);
  const generation = useRef(0);
  const pending = useRef(null);
  const settleTimer = useRef(null);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const target = sharedFailed ? HYBRID_MODES.LEGACY : intended;

  // Each active renderer invokes this after actually drawing an animation frame.
  // No timeout-based guessing that the new WebGL canvas is ready.
  const onFrame = useCallback((which) => {
    const wait = pending.current;
    if (!wait || wait.to !== which || wait.token !== generation.current) return;
    pending.current = null;
    // Ensures the newly enabled layer has entered a normal browser paint.
    requestAnimationFrame(() => {
      if (wait.token !== generation.current) return;
      setVisible(which);
      clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => {
        if (wait.token !== generation.current) return;
        setActive(onlyActive(which));
      }, HYBRID_FADE_MS + 60);
    });
  }, []);

  useEffect(() => {
    const token = ++generation.current;
    clearTimeout(settleTimer.current);
    pending.current = null;
    if (visibleRef.current === target) {
      setActive(onlyActive(target));
      return undefined;
    }
    // Keep the outgoing canvas running while the incoming one warms up.
    setActive(bothActive());
    pending.current = { to: target, token };
    return () => {
      if (generation.current === token) pending.current = null;
    };
  }, [target]);

  useEffect(() => () => {
    ++generation.current;
    clearTimeout(settleTimer.current);
    pending.current = null;
  }, []);

  const failShared = useCallback(() => {
    setSharedFailed(true);
  }, []);

  const layer = (name) => ({
    position: 'absolute', inset: 0, width: '100%', height: '100%',
    opacity: visible === name ? 1 : 0,
    transition: `opacity ${HYBRID_FADE_MS}ms ease-in-out`,
    // Leave canvas pixel dimensions intact: never use display:none here.
    visibility: 'visible',
    pointerEvents: visible === name ? 'auto' : 'none',
    willChange: 'opacity',
  });

  return (
    <div className="unity-hybrid-stage" aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <div data-unity-renderer="legacy" style={layer(HYBRID_MODES.LEGACY)}>
        <ConfigurableUnityParticles
          className="unity-webgl-scene"
          {...COMMON} progress={progress} active={active.legacy}
          onFrameReady={() => onFrame(HYBRID_MODES.LEGACY)}
        />
        <XMBFoundationLayer progress={progress} />
      </div>
      {!sharedFailed && (
        <div data-unity-renderer="shared" style={layer(HYBRID_MODES.SHARED)}>
          <UnifiedUnityScene
            {...COMMON} progress={progress} active={active.shared}
            onFrameReady={() => onFrame(HYBRID_MODES.SHARED)}
            onFailure={failShared}
          />
        </div>
      )}
    </div>
  );
}
