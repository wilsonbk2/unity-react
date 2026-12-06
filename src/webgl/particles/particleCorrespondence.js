/** Stable material identity is separate from an authored buffer slot.
 * Match nearby spatial ranks WITHIN compatible authored role/size cohorts.
 * Every destination slot is used exactly once. The idle seed arrays and
 * target buffers are never permuted or regenerated.
 */
export class ParticleCorrespondence {
  constructor(seeds, count) {
    this.map = new Uint32Array(count);
    this.sourceCodes = new Uint32Array(count);
    this.targetCodes = new Uint32Array(count);
    // Morton codes are exact 30-bit integers; doubles add no precision.
    this.compareSource = (a, b) => this.sourceCodes[a] - this.sourceCodes[b] || a - b;
    this.compareTarget = (a, b) => this.targetCodes[a] - this.targetCodes[b] || a - b;
    const groups = new Map(), spatialGroups = new Map();
    for (let i = 0; i < count; i++) {
      const z = seeds[i * 4 + 2];
      const tier = z < 0.30 ? 0 : z < 0.70 ? 1 : z < 0.93 ? 2 : 3;
      // Preserve shell/tail/fold role, all three fronts and four sides,
      // Foundation secondary membership, size tier, and fold wisp class.
      const key = i % 1200 + 1200 * tier + (seeds[i * 4 + 1] > 0.76 ? 4800 : 0);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
      if (!spatialGroups.has(tier)) spatialGroups.set(tier, []);
      spatialGroups.get(tier).push(i);
      this.map[i] = i;
    }
    this.groups = [...groups.values()].map(ids => ({ source: [...ids], target: [...ids] }));
    // Study shaders have no Chaos emitter-role dependence. Larger spatial
    // neighborhoods preserve their negative space instead of mixing thin strands
    // into a cloud; fixed size classes still prevent a visual material jump.
    this.spatialGroups = [...spatialGroups.values()].map(ids => ({ source: [...ids], target: [...ids] }));
  }

  match(source, target, enabled = true, spatialOnly = false) {
    const { map, sourceCodes, targetCodes } = this;
    if (!enabled) { for (let i = 0; i < map.length; i++) map[i] = i; return map; }
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (const data of [source, target]) for (let i = 0; i < data.length; i++) {
      const axis = i % 3;
      low[axis] = Math.min(low[axis], data[i]); high[axis] = Math.max(high[axis], data[i]);
    }
    const scale = high.map((v, a) => 1023 / Math.max(0.0001, v - low[a]));
    const spread = x => {
      let n = x & 1023;
      n = (n | (n << 16)) & 0x030000ff;
      n = (n | (n << 8)) & 0x0300f00f;
      n = (n | (n << 4)) & 0x030c30c3;
      return (n | (n << 2)) & 0x09249249;
    };
    for (const [data, codes] of [[source, sourceCodes], [target, targetCodes]]) {
      for (let i = 0; i < map.length; i++) {
        const k = i * 3;
        codes[i] = (spread((data[k] - low[0]) * scale[0]) |
          (spread((data[k + 1] - low[1]) * scale[1]) << 1) |
          (spread((data[k + 2] - low[2]) * scale[2]) << 2)) >>> 0;
      }
    }
    for (const group of spatialOnly ? this.spatialGroups : this.groups) {
      group.source.sort(this.compareSource);
      group.target.sort(this.compareTarget);
      // Keep the original correspondence if this local proposal costs more.
      let assigned = 0, original = 0;
      for (let n = 0; n < group.target.length; n++) {
        const a = group.source[n] * 3, b = group.target[n] * 3;
        for (let c = 0; c < 3; c++) {
          assigned += (source[a + c] - target[b + c]) ** 2;
          original += (source[b + c] - target[b + c]) ** 2;
        }
      }
      for (let n = 0; n < group.target.length; n++) {
        const destination = group.target[n];
        map[destination] = assigned < original ? group.source[n] : destination;
      }
    }
    return map;
  }
}
