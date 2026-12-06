/** Navigation uses discrete anchors. Interpolate the wave independently so the
 * existing particle/optical readiness and navigation semantics remain intact. */
export function createJourneyWaveTimeline(duration = 2.2) {
  let current = 0, from = 0, target = 0, started = 0;
  return {
    update(next, time, reduced = false) {
      if (reduced || next < 0 || next > 0.12) {
        current = from = target = next; started = time; return current;
      }
      const t = Math.max(0, Math.min(1, (time-started)/duration));
      current = from + (target-from)*t*t*(3-2*t);
      if (next !== target) { from = current; target = next; started = time; }
      return current;
    },
  };
}
