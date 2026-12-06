/**
 * Delivery 5 optional diagnostics. No WebGL calls, no React render loop.
 * Displays *measured display frame intervals*, not GPU or CPU utilization.
 */
export function createFrameMonitor(node, { maxSamples = 120 } = {}) {
  const samples = [];
  let previous = null;
  let lastPaint = -Infinity;
  let paused = false;
  const sampleCount = Math.max(2, Math.floor(maxSamples));

  function reset() {
    previous = null;
    samples.length = 0;
    lastPaint = -Infinity;
    if (node) node.textContent = 'FPS: sampling…';
  }

  function record(timestampMs) {
    if (paused || !Number.isFinite(timestampMs)) return null;
    if (previous !== null) {
      const dt = timestampMs - previous;
      // Exclude genuine tab suspensions from live frame statistics.
      if (dt > 0 && dt < 1000) {
        samples.push(dt);
        if (samples.length > sampleCount) samples.shift();
      }
    }
    previous = timestampMs;
    if (samples.length < 5 || timestampMs - lastPaint < 900) return null;
    lastPaint = timestampMs;
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const ordered = [...samples].sort((a, b) => a - b);
    const p95 = ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * 0.95) - 1)];
    const stats = { fps: 1000 / mean, p95Ms: p95, samples: samples.length };
    if (node) node.textContent = `${stats.fps.toFixed(1)} FPS  |  p95 ${stats.p95Ms.toFixed(1)} ms`;
    return stats;
  }

  function setPaused(value) {
    paused = Boolean(value);
    if (!paused) reset();
  }
  return { record, reset, setPaused };
}
