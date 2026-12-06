/** Opacity coordinator for the existing independent XMB context. It never
 * samples an intermediate chapter on a direct jump and never changes art.
 * Retargeting preserves the displayed surface and its fade velocity.
 */
export class SecondaryMotion {
  constructor(initial = 'home') {
    this.scene = initial;
    this.opacity = 1;
    this.velocity = 0;
  }

  update(target, weight, dt, reduced = false) {
    if (reduced) { this.scene = target; this.opacity = 1; this.velocity = 0; return this; }
    const goal = this.scene === target ? Math.max(0, Math.min(1, weight)) : 0;
    const omega = 16;
    const offset = this.opacity - goal;
    const impulse = this.velocity + omega * offset;
    const decay = Math.exp(-omega * Math.max(0, dt));
    this.opacity = goal + (offset + impulse * dt) * decay;
    this.velocity = (this.velocity - omega * impulse * dt) * decay;
    if (this.scene !== target && this.opacity < 0.001) {
      this.scene = target; this.opacity = 0; this.velocity = 0;
    }
    return this;
  }
}
