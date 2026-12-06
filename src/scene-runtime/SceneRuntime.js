/**
 * Phase 5 Delivery 2 - a single animation clock for the shared WebGL scene.
 * Owns no GPU resources; the React host owns the renderer lifecycle.
 */
export class SceneRuntime {
  constructor(draw, { reducedMotion = false } = {}) {
    this.draw = draw;
    this.reducedMotion = reducedMotion;
    this.frame = 0;
    this.time = 0;
    this.previousTimestamp = null;
    this.running = false;
    this.onFrame = this.onFrame.bind(this);
    this.onVisibilityChange = this.onVisibilityChange.bind(this);
  }

  requestNextFrame() {
    // Never queue a callback while the tab is hidden. Browser throttling
    // alone still leaves unnecessary work and delayed frame handoffs.
    if (this.running && !document.hidden && this.frame === 0) {
      this.frame = requestAnimationFrame(this.onFrame);
    }
  }

  onVisibilityChange() {
    if (!this.running) return;
    this.previousTimestamp = null;
    if (document.hidden) {
      if (this.frame !== 0) cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else {
      this.requestNextFrame();
    }
  }

  onFrame(timestamp) {
    this.frame = 0;
    if (!this.running || document.hidden) {
      this.previousTimestamp = null;
      return;
    }
    const dt = this.previousTimestamp === null
      ? 0
      : Math.min(0.05, Math.max(0, (timestamp - this.previousTimestamp) / 1000));
    this.previousTimestamp = timestamp;
    if (!this.reducedMotion) this.time += dt;
    this.draw({ time: this.time, delta: this.reducedMotion ? 0 : dt });
    this.requestNextFrame();
  }

  start() {
    if (this.running) return;
    this.running = true;
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.previousTimestamp = null;
    this.requestNextFrame();
  }

  stop() {
    this.running = false;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.frame !== 0) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.previousTimestamp = null;
  }
}
