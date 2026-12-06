/** Scene descriptions are data; the existing engines own GPU resources. */
export const XMB_GEOMETRIES = Object.freeze(['classic', 'helix', 'torus', 'fold', 'opening-veil', 'shockwave']);

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function instances(values, kind) {
  if (!Array.isArray(values)) throw new Error(`Scene ${kind} must be an array`);
  const ids = new Set();
  return values.map(value => {
    if (!value?.id || ids.has(value.id)) throw new Error(`Scene ${kind} requires unique IDs`);
    ids.add(value.id);
    if (kind === 'surfaces' && !XMB_GEOMETRIES.includes(value.geometry)) {
      throw new Error(`Unsupported XMB geometry: ${value.geometry}`);
    }
    return { ...value, transform: { ...value.transform }, options: { ...value.options } };
  });
}

export function defineSceneComposition(spec) {
  if (!spec || typeof spec.id !== 'string' || !spec.id.trim()) {
    throw new Error('Scene composition requires a scene ID');
  }
  const surfaces = instances(spec.surfaces ?? (spec.wave?.enabled === true
    ? [{ id: 'wave', geometry: spec.wave.geometry ?? 'classic' }] : []), 'surfaces');
  const streams = instances(spec.streams ?? (spec.particles?.enabled !== false
    ? [{ id: 'particles', formation: spec.particles?.formation ?? 'legacy-story-target' }] : []), 'streams');
  const effects = instances(spec.effects ?? [], 'effects');
  return freeze({
    id: spec.id, surfaces, streams, effects,
    ...(spec.shareSimulation ? { shareSimulation: true } : {}),
    // Compatibility for the existing coordinator and editor.
    wave: { enabled: surfaces.length > 0, geometry: surfaces[0]?.geometry ?? 'classic' },
    particles: { enabled: streams.length > 0, formation: streams[0]?.formation ?? 'legacy-story-target' },
  });
}
