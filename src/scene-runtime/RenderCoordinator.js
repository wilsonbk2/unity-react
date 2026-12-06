import { createJourneyWaveTimeline } from '../webgl/xmb/journeyWaveTimeline.js';
import { validateSharedDepthContext } from './SceneCamera';
import { openingWavePose } from '../scenes/openingArt.js';

/**
 * Phase 5 Delivery 2 - one transparent canvas, shared color and depth buffers.
 * Wave first records actual surface depth (with alpha cutoff), then particles
 * draw depth-tested on BOTH sides without overwriting the depth buffer.
 * Decorative XMB sparkles remain an additive, unoccluded final atmosphere.
 *
 * This is depth-aware compositing, NOT yet wave-surface particle emission.
 */
export class RenderCoordinator {
  constructor(renderer, { wave, sparkles, particles, surfaceGroups }, { depthMode = false } = {}) {
    this.renderer = renderer;
    this.gl = renderer.gl;
    this.wave = wave;
    this.sparkles = sparkles;
    this.particles = particles;
    this.surfaceGroups = surfaceGroups;
    this.journeyTimeline = createJourneyWaveTimeline();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Keep depth-buffer allocation for future interactions, but render the
    // authentic XMB wave using its proven legacy compositing by default.
    this.depthMode = Boolean(depthMode);
    validateSharedDepthContext(this.gl);
  }

  prepareParticleBlend() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  render({ progress, time, composition = null, surfaceTransform = {} }) {
    const gl = this.gl;
    // Preserve Delivery 2's exact Foundation activation: unlike new scenes,
    // the authentic PS3 homage is intentionally shown only at its anchor.
    const foundationAnchor = Number.isFinite(progress) &&
      Math.abs(progress - 0.12) < 0.00001;
    const waveProgress = this.journeyTimeline.update(progress, time, this.reducedMotion);
    const journeyActive = (waveProgress > 0.00001 && waveProgress < 0.11999) ||
      (Math.abs(waveProgress-progress) > 0.000001 && waveProgress >= 0 && waveProgress <= 0.12);
    const waveEnabled = journeyActive || (composition
      ? (composition.wave.enabled &&
        (composition.id !== 'foundation' || foundationAnchor))
      : foundationAnchor);
    const particlesEnabled = composition?.particles?.enabled !== false;
    const surfaces = this.surfaceGroups?.get(journeyActive ? 'chaos' : composition?.id);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (surfaces && waveEnabled) {
      // Authored transparent veils retain their approved paint order. The
      // experimental single-surface depth pass remains scoped to classic waves.
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      this.prepareParticleBlend();
      if (particlesEnabled) this.particles.render();
      const pose = composition.id === 'home' ? openingWavePose(
        gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight) < 0.86,
      ) : surfaceTransform;
      surfaces.render(time, pose, this.sparkles, time, { progress: waveProgress, reducedMotion: this.reducedMotion });
    } else if (waveEnabled && this.wave && !this.depthMode) {
      // PARITY: match the independent legacy canvases' paint order exactly:
      // particles behind a single transparent wave pass; XMB sparkles last.
      // No hard alpha-depth cutoff or depth-test silhouette can alter the wave.
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      this.prepareParticleBlend();
      if (particlesEnabled) this.particles.render();
      this.wave.render(time);
      if (this.sparkles) this.sparkles.render(time, this.wave.getTransform());
    } else if (waveEnabled && this.wave) {
      // OPT-IN experimental true depth: compare with ?unitydepth=experimental.
      // Pass 1: record wave depth without coloring the background. Only
      // sufficiently opaque XMB fragments write depth (shader alpha cutoff).
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.colorMask(false, false, false, false);
      this.wave.render(time, { sharedDepth: true });
      gl.colorMask(true, true, true, true);

      // Pass 2: particles farther away than the wave. These stay visible
      // through the translucent surface once the wave color is blended.
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.depthFunc(gl.GREATER);
      this.prepareParticleBlend();
      if (particlesEnabled) this.particles.render();

      // Pass 3: translucent wave in front of the distant particles.
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      this.wave.render(time, { sharedDepth: true, colorOnly: true });

      // Pass 4: particles in front of the surface, plus particles outside
      // its silhouette. Re-use animation buffers, no extra CPU simulation.
      this.prepareParticleBlend();
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      if (particlesEnabled) this.particles.render({ drawOnly: true });

      if (this.sparkles) {
        // Legacy additive highlights are still an atmospheric overlay.
        gl.disable(gl.DEPTH_TEST);
        this.sparkles.render(time, this.wave.getTransform());
      }
    } else {
      gl.disable(gl.DEPTH_TEST);
      this.prepareParticleBlend();
      if (particlesEnabled) this.particles.render();
    }

    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
}
