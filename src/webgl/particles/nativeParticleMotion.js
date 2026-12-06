import { buildDatabaseTarget } from './databaseNetwork.js';
import { buildETLWeaveTarget } from './etlWeave.js';
import { SCENE_REGISTRY } from '../../scenes/sceneRegistry.js';
import { OPENING_POSE } from '../../scenes/openingArt.js';
import { foundationSpatialForScene } from '../spatial/foundationSpatial.js';
import { getSceneParticleAppearance, hexToParticleRgb } from './particleAppearance.js';
import { buildAwakeningTarget } from './particleAwakening.js';
import { buildChaosTarget } from './particleChaos.js';
import { buildFoundationTarget } from './particleFoundation.js';
import { MOTION_PROFILES, smoothMotion, springPhase, identityNoise, clamp01 } from './motionProfiles.js';
import { ParticleCorrespondence } from './particleCorrespondence.js';

const SPATIAL = ['positionX', 'positionY', 'positionZ', 'rotationX', 'rotationY', 'rotationZ',
  'scaleX', 'scaleY', 'scaleZ', 'cameraDistance', 'perspectiveStrength', 'minZ', 'maxZ'];
const SIZE = 0, OPACITY = 1, BRIGHTNESS = 2, GLOW = 3, POINTER = 4, COLOR = 5, ACCENT = 8;
const POSE = 11, WEIGHTS = POSE + SPATIAL.length, ENERGY = WEIGHTS + 7, FLOW = ENERGY + 1, VISUAL_COUNT = FLOW + 1;
const scenes = Object.fromEntries(SCENE_REGISTRY.map((scene, index) => [scene.id, { ...scene, index }]));

function sample(state, id, output, time) {
  if (id === 'home') buildAwakeningTarget(state, output, time);
  else if (id === 'chaos') buildChaosTarget(state, output, time);
  else if (id === 'database') buildDatabaseTarget(state, output, time);
  else if (id === 'etl') buildETLWeaveTarget(state, output, time);
  else if (id === 'foundation') buildFoundationTarget(state, output, time + state.foundationPhaseOffset);
  else output.set(state.stageTargets[scenes[id].particleTargetIndex]);
}

export function authoredAppearance(id, capacity) {
  const a = { ...getSceneParticleAppearance(id) };
  if (id === 'home') Object.assign(a, { pointSize: 2.45, opacity: 0.91, pointerStrength: 0.55,
    brightness: 1.65, glow: 1.55, particleCount: capacity,
    rgb: [0.38, 0.82, 1.0], accentRgb: [0.75, 0.61, 1.0] });
  a.rgb ??= hexToParticleRgb(a.color); a.accentRgb ??= hexToParticleRgb(a.accentColor);
  // Ecosystem reuses the standard interactive native material and buffers.
  if (id === 'ecosystem') Object.assign(a, { particleCount: 4200, pointSize: 3.6, opacity: .78, brightness: 1.55, glow: 1.2, pointerStrength: 1.15 });
  a.particleCount = Math.min(capacity, Math.max(0, Math.floor(a.particleCount)));
  return a;
}

/** An adapter around the EXISTING scene samplers and native WebGL buffers.
 * It owns only the journey between authored fields. Idle geometry and motion
 * continue through the original paths. A material ID may occupy another
 * compatible art slot after a handoff; slot indices/settings never change.
 */
export class NativeParticleMotion {
  constructor(system, densityIndices) {
    this.system = system;
    this.state = system.state;
    const count = this.state.particleCount;
    const xyz = () => new Float32Array(count * 3);
    const seeds = () => new Float32Array(count * 4);
    this.active = false;
    this.correspondenceEnabled = true;
    this.routesEnabled = true;
    this.correspondence = new ParticleCorrespondence(this.state.seedData, count);
    this.identityAtSlot = Uint32Array.from({ length: count }, (_, i) => i);
    this.identityScratch = new Uint32Array(count);
    this.rank = new Uint32Array(count);
    densityIndices.forEach((id, rank) => { this.rank[id] = rank; });
    this.renderSeeds = this.state.seedData.slice();
    this.presence = new Float32Array(count * 2);
    // Only alpha varies each frame. Size seed already lives in the canonical
    // GPU seed buffer, so it need not be retransmitted with every alpha.
    this.alphaData = new Float32Array(count);
    this.alphaData.fill(1);
    for (let i = 0; i < count; i++) {
      this.presence[i * 2] = 1;
      this.presence[i * 2 + 1] = this.state.seedData[i * 4 + 2];
    }
    // Native journeys and the legacy entrance path never run concurrently.
    // Reuse their existing frozen-source/target scratch stores.
    this.source = this.state.openingTransitionStartData; this.sourceVelocity = xyz(); this.sourceReference = xyz();
    this.sourceReferenceVelocity = xyz(); this.sourceSeed = seeds(); this.sourceSeedVelocity = seeds();
    this.sourceAlpha = new Float32Array(count); this.sourceAlphaVelocity = new Float32Array(count);
    this.velocity = xyz(); this.referenceVelocity = xyz(); this.seedVelocity = seeds();
    this.alphaVelocity = new Float32Array(count);
    this.sourceLive = xyz(); this.sourceOrigin = xyz(); this.destinationLive = xyz();
    this.destinationReference = this.state.openingTransitionTargetData; this.route = xyz(); this.delay = new Float32Array(count);
    this.visual = new Float64Array(VISUAL_COUNT); this.visualVelocity = new Float64Array(VISUAL_COUNT);
    this.visualFrom = new Float64Array(VISUAL_COUNT); this.visualFromVelocity = new Float64Array(VISUAL_COUNT);
    this.visualTarget = new Float64Array(VISUAL_COUNT);
    this.spatial = {}; this.weights = new Float64Array(7);
    this.frame = { active: false, weights: this.weights, progress: 1, from: 'home', to: 'home' };
    this.weights[0] = 1;
    this.state.motionFrame = this.frame;
    this.seedBuffer = system.renderer.createBuffer(this.renderSeeds);
    this.presenceBuffer = system.renderer.createBuffer(this.alphaData);
    this.dirty = true;
  }

  captureVisual(id) {
    const s = this.state, p = this.system, v = this.visual;
    v[SIZE] = s.pointSize; v[OPACITY] = s.opacity; v[BRIGHTNESS] = p.particleBrightness;
    v[GLOW] = p.particleGlow; v[POINTER] = s.pointerStrength;
    v.set(s.color, COLOR); v.set(s.accentColor, ACCENT);
    const pose = p.getCurrentParticleSpatial();
    SPATIAL.forEach((key, i) => { v[POSE + i] = pose[key]; });
    if (!this.active) { v.fill(0, WEIGHTS, ENERGY); v[WEIGHTS + scenes[id].index] = 1; }
    v[ENERGY] = s.energy;
    if (!this.active) v[FLOW] = 0;
  }

  refreshTarget() {
    const appearance = authoredAppearance(this.to, this.state.particleCount), v = this.visualTarget;
    this.destinationCount = appearance.particleCount;
    v[SIZE] = appearance.pointSize; v[OPACITY] = appearance.opacity; v[BRIGHTNESS] = appearance.brightness;
    v[GLOW] = appearance.glow; v[POINTER] = appearance.pointerStrength;
    v.set(appearance.rgb, COLOR); v.set(appearance.accentRgb, ACCENT);
    const pose = this.to === 'home' ? { ...foundationSpatialForScene('home'), ...OPENING_POSE }
      : foundationSpatialForScene(this.to);
    SPATIAL.forEach((key, i) => { v[POSE + i] = pose[key]; });
    v.fill(0, WEIGHTS, ENERGY); v[WEIGHTS + scenes[this.to].index] = 1;
  }

  start(id) {
    const p = this.system, s = this.state, wasActive = this.active, from = p.particleSceneId;
    if (id === from || !s.stageTargets.length) return;
    // Refresh the tangent at the navigation instant instead of inheriting a
    // whole-frame backward secant. This cost occurs on retarget only.
    if (wasActive && s.time - this.startTime > 0.0002) {
      // Opening uses a quantized authored path table. Estimate its physical
      // tangent over a frame rather than amplifying a table-cell boundary.
      const window = this.liveSourceId === 'home' || this.to === 'home' ? 1 / 120 : 0.0001;
      this.captureTangents = true;
      try {
        this.evaluate(Math.max(this.startTime, s.time - window));
        this.evaluate(s.time);
      } finally { this.captureTangents = false; }
    }
    // An authored emitter wrap is a recycling event, not launch momentum.
    // Preserve ordinary velocities; never turn a wrap into a ballistic streak.
    if (wasActive) for (let k = 0; k < this.velocity.length; k += 3) {
      if (Math.hypot(this.velocity[k], this.velocity[k + 1], this.velocity[k + 2]) > 12) {
        this.velocity[k] = this.velocity[k + 1] = this.velocity[k + 2] = 0;
      }
    }
    this.captureVisual(from);
    this.visualFrom.set(this.visual);
    if (wasActive) this.visualFromVelocity.set(this.visualVelocity);
    else this.visualFromVelocity.fill(0);
    this.to = id; this.from = from;
    this.liveSourceId = wasActive ? null : from;
    this.startTime = s.time; this.lastTime = s.time;
    const profile = MOTION_PROFILES[id];
    this.duration = Math.max(profile.duration, MOTION_PROFILES[from].duration * 0.92);
    this.refreshTarget(); this.visualTarget[ENERGY] = s.energy; this.visualTarget[FLOW] = 0;
    sample(s, id, this.destinationLive, s.time);
    const studyPair = scenes[from].particleTargetIndex >= 2 && scenes[id].particleTargetIndex >= 2
      && this.weights[1] < 1e-8;
    const map = this.correspondence.match(s.positionData, this.destinationLive, this.correspondenceEnabled, studyPair);
    if (!wasActive) {
      // s.time is the last authored frame already present in the native buffer.
      this.sourceLive.set(s.positionData);
    }
    // Reference data has an authored shading purpose as well as a morph role.
    this.referenceIsLive = id === 'home' || (id === 'foundation' && scenes[from].progress > 0.12);
    if (this.referenceIsLive) this.destinationReference.set(this.destinationLive);
    else if (scenes[id].particleTargetIndex >= 2) this.destinationReference.set(s.stageTargets[scenes[id].particleTargetIndex]);
    else this.destinationReference.set(s.targetData);
    const count = s.particleCount;
    for (let i = 0; i < count; i++) {
      const original = map[i], k = i * 3, o = original * 3;
      this.identityScratch[i] = this.identityAtSlot[original];
      for (let a = 0; a < 3; a++) {
        this.source[k + a] = s.positionData[o + a];
        this.sourceVelocity[k + a] = wasActive ? this.velocity[o + a] : 0;
        this.sourceReference[k + a] = s.targetData[o + a];
        this.sourceReferenceVelocity[k + a] = wasActive ? this.referenceVelocity[o + a] : 0;
      }
      for (let a = 0; a < 4; a++) {
        this.sourceSeed[i * 4 + a] = wasActive ? this.renderSeeds[original * 4 + a] : s.seedData[original * 4 + a];
        this.sourceSeedVelocity[i * 4 + a] = wasActive ? this.seedVelocity[original * 4 + a] : 0;
      }
      this.sourceAlpha[i] = wasActive ? this.presence[original * 2] : +(this.rank[original] < p.visibleParticleCount);
      this.sourceAlphaVelocity[i] = wasActive ? this.alphaVelocity[original] : 0;
      const noise = identityNoise(this.identityScratch[i]);
      this.delay[i] = profile.stagger * (0.25 + noise * 0.75);
      const dx = this.destinationLive[k] - this.source[k], dy = this.destinationLive[k + 1] - this.source[k + 1];
      const dz = this.destinationLive[k + 2] - this.source[k + 2];
      const distance = Math.hypot(dx, dy, dz);
      const reach = this.routesEnabled ? Math.min(0.32, distance * profile.bend) : 0;
      const side = this.source[k + 1] < 0 ? -1 : 1;
      // Cohesive, bounded arcs follow the outgoing hemisphere/stream axis.
      // No arbitrary center waypoint, additive random walk, or new idle force.
      const norm = Math.max(0.1, Math.hypot(dx, dy));
      this.route[k] = -dy / norm * reach * side * 0.45;
      this.route[k + 1] = Math.abs(dx) / norm * reach * side;
      this.route[k + 2] = reach * (noise - 0.5) * 0.7;
    }
    this.identityAtSlot.set(this.identityScratch);
    // Keep the native source index map for live motion through correspondence.
    this.sourceMap = map;
    if (!wasActive) this.sourceOrigin.set(this.sourceLive);
    this.active = true;
    p.particleSceneId = id;
    s.storyProgress = scenes[id].progress; s.activeAnchorProgress = s.storyProgress;
    s.targetStageIndex = scenes[id].particleTargetIndex;
    s.stageTransitionFrom = s.currentStageIndex; s.stageTransitionTo = s.targetStageIndex;
    s.stageTransitionActive = s.targetStageIndex >= 2;
    s.openingTransitionActive = !s.stageTransitionActive;
    s.openingTransitionType = id === 'home' ? 'to-awakening' : id === 'foundation' ? 'chaos-to-foundation'
      : from === 'home' ? 'entry-to-chaos' : 'foundation-to-chaos';
    s.openingTransitionDuration = this.duration; s.openingTransitionStartTime = s.time;
    s.stageTransitionStartTime = s.time; s.stageTransitionFreezeSource = wasActive;
    s.morph = 0;
    this.frame.from = from; this.frame.to = id; this.frame.active = true;
    this.evaluate(s.time);
  }

  writeVisual() {
    const s = this.state, p = this.system, v = this.visual;
    s.pointSize = Math.max(0.1, v[SIZE]); s.opacity = clamp01(v[OPACITY]);
    p.particleBrightness = Math.max(0, v[BRIGHTNESS]); p.particleGlow = Math.max(0, v[GLOW]);
    s.pointerStrength = Math.max(0, v[POINTER]); s.energy = clamp01(v[ENERGY]);
    for (let i = 0; i < 3; i++) { s.color[i] = v[COLOR + i]; s.accentColor[i] = v[ACCENT + i]; }
    SPATIAL.forEach((key, i) => { this.spatial[key] = v[POSE + i]; });
    for (let i = 0; i < 7; i++) this.weights[i] = clamp01(v[WEIGHTS + i]);
  }

  setEnergy(value) { this.visualTarget[ENERGY] = value; }

  reset() {
    this.active = false;
    this.frame.active = false; this.frame.progress = 1;
    this.frame.from = this.frame.to = 'home';
    this.weights.fill(0); this.weights[0] = 1;
    this.visualVelocity.fill(0);
    this.renderSeeds.set(this.state.seedData);
    this.alphaData.fill(1);
    for (let i = 0; i < this.state.particleCount; i++) {
      this.identityAtSlot[i] = i; this.presence[i * 2] = 1;
    }
    this.system.particleSceneId = 'home';
    this.system.openingSpatialHandoff = null;
    this.system.applySceneParticleAppearance();
    this.dirty = true;
  }

  evaluate(time) {
    const s = this.state, p = this.system;
    const elapsed = Math.max(0, time - this.startTime), dt = time - this.lastTime;
    const phase = springPhase(elapsed, this.duration), blend = smoothMotion(phase);
    // Derivatives are consumed only at navigation. Preserve the original
    // tiny-time interruption case; otherwise start() probes the exact tangent.
    const capture = dt > 0 && (this.captureTangents || elapsed <= 0.0002);
    // Preserve current material momentum on an interrupted handoff, then
    // relinquish it smoothly to the destination's continuing authored flow.
    const inertia = 0.38 * (1 - Math.exp(-elapsed / 0.38));
    // start() already sampled this exact instant; reuse it during capture.
    if (elapsed > 0) {
      if (this.liveSourceId) sample(s, this.liveSourceId, this.sourceLive, time);
      sample(s, this.to, this.destinationLive, time);
    }
    if (this.referenceIsLive) this.destinationReference.set(this.destinationLive);
    for (let i = 0; i < s.particleCount; i++) {
      const k = i * 3, sourceK = this.sourceMap[i] * 3, seedK = i * 4;
      const w = smoothMotion((phase - this.delay[i]) / (1 - this.delay[i]));
      const hold = 1 - w, curve = 16 * w * w * hold * hold;
      for (let a = 0; a < 3; a++) {
        const live = this.liveSourceId ? this.sourceLive[sourceK + a] - this.sourceOrigin[sourceK + a] : 0;
        const source = this.source[k + a] + live + this.sourceVelocity[k + a] * inertia;
        const next = source * hold + this.destinationLive[k + a] * w + this.route[k + a] * curve;
        const ref = (this.sourceReference[k + a] + this.sourceReferenceVelocity[k + a] * inertia) * hold
          + this.destinationReference[k + a] * w;
        if (capture) {
          this.velocity[k + a] = (next - s.positionData[k + a]) / dt;
          this.referenceVelocity[k + a] = (ref - s.targetData[k + a]) / dt;
        }
        s.positionData[k + a] = next; s.targetData[k + a] = ref;
      }
      for (let a = 0; a < 4; a++) {
        const next = (this.sourceSeed[seedK + a] + this.sourceSeedVelocity[seedK + a] * inertia) * hold
          + s.seedData[seedK + a] * w;
        if (capture) this.seedVelocity[seedK + a] = (next - this.renderSeeds[seedK + a]) / dt;
        this.renderSeeds[seedK + a] = next;
      }
      const alpha = clamp01((this.sourceAlpha[i] + this.sourceAlphaVelocity[i] * inertia) * hold
        + +(this.rank[i] < this.destinationCount) * w);
      if (capture) this.alphaVelocity[i] = (alpha - this.presence[i * 2]) / dt;
      this.presence[i * 2] = alpha;
      this.alphaData[i] = this.presence[i * 2];
    }
    for (let i = 0; i < VISUAL_COUNT; i++) {
      let next = (this.visualFrom[i] + this.visualFromVelocity[i] * inertia) * (1 - blend) + this.visualTarget[i] * blend;
      if (i === FLOW) next += 16 * blend * blend * (1 - blend) ** 2 * (1 - this.visualFrom[FLOW]);
      if (capture) this.visualVelocity[i] = (next - this.visual[i]) / dt;
      this.visual[i] = next;
    }
    this.writeVisual(); this.frame.flowLife = this.visual[FLOW]; this.frame.progress = blend; this.lastTime = time;
    s.currentOpeningProgress = blend;
    s.morph = blend;
    p.visibleParticleCount = s.particleCount;
    p.positionDirty = p.targetDirty = this.dirty = true;
    if (elapsed >= this.duration - 1e-9) this.finish();
  }

  finish() {
    const s = this.state, p = this.system;
    sample(s, this.to, s.positionData, s.time);
    if (this.referenceIsLive) this.destinationReference.set(s.positionData);
    s.targetData.set(this.destinationReference);
    s.currentStageIndex = scenes[this.to].particleTargetIndex; s.targetStageIndex = s.currentStageIndex;
    s.openingState = this.to === 'home' ? 'awakening' : this.to === 'chaos' ? 'chaos' : this.to === 'foundation' ? 'foundation' : 'stage';
    s.openingTransitionActive = s.stageTransitionActive = s.stageTransitionFreezeSource = false;
    s.openingTransitionType = null; s.currentOpeningProgress = 1; s.morph = 0;
    this.visual.set(this.visualTarget); this.visualVelocity.fill(0); this.writeVisual();
    p.visibleParticleCount = this.destinationCount;
    this.renderSeeds.set(s.seedData);
    this.alphaData.fill(1);
    for (let i = 0; i < s.particleCount; i++) this.presence[i * 2] = 1;
    this.active = false; this.frame.active = false; this.frame.progress = 1; this.frame.flowLife = 0;
    p.openingSpatialHandoff = null;
    p.positionDirty = p.targetDirty = this.dirty = true;
  }

  upload() {
    if (!this.dirty) return;
    const p = this.system;
    p.renderer.updateBuffer(this.seedBuffer, this.renderSeeds, p.gl.DYNAMIC_DRAW);
    p.renderer.updateBuffer(this.presenceBuffer, this.alphaData, p.gl.DYNAMIC_DRAW);
    this.dirty = false;
  }

  destroy() {
    this.system.gl.deleteBuffer(this.seedBuffer);
    this.system.gl.deleteBuffer(this.presenceBuffer);
  }
}
