import { neuralUniforms, neuralMotion, neuralRaster } from './particles/databaseShaders.js';
import { CHAOS_FLOW } from './particles/particleChaosExplosion.js';

/*
 * shaders.js
 *
 * Structural particle shaders with XYZ perspective.
 *
 * Opening V8.7 disables the per-particle hover brightening for the
 * hero scene and replaces it with a subtle apex-energy glow where the
 * particle stream and XMB waves converge. Other scenes retain hover.
 * Click: temporary 3D scatter with automatic recovery.
 */

export const PARTICLE_CAMERA = {
  distance: 2.65,
  minZ: -0.85,
  maxZ: 1.15,
};

/* ============================================================
   SHARED VERTEX MOTION
============================================================ */

const vertexMotion = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  float h = dot(p, p + vec2(45.32));
  p += vec2(h);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);

  f = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(
    mix(a, b, f.x),
    mix(c, d, f.x),
    f.y
  );
}

vec2 animateParticle(
  vec2 startPosition,
  vec2 targetPosition,
  out float pointerFalloff
) {
  float morph = smoothstep(
    0.0,
    1.0,
    uMorph
  );

  vec2 position = mix(
    startPosition,
    targetPosition,
    morph
  );

  float phase = aSeed.x * 6.28318530718;

  float driftTime =
    uTime * (0.18 + aSeed.w * 0.18);

  vec2 drift = vec2(
    sin(driftTime + phase),
    cos(driftTime * 0.87 + phase * 1.37)
  );

  vec2 noiseInput =
    position * 3.5 +
    aSeed.xy * 18.0 +
    uTime * 0.035;

  float noiseA = noise(noiseInput);

  float noiseB = noise(
    noiseInput + vec2(17.31, 9.47)
  );

  vec2 proceduralFlow = vec2(
    noiseA - 0.5,
    noiseB - 0.5
  );

  float transitionLife =
    mix(1.0 - abs(morph * 2.0 - 1.0), uFlowLife, uMotionActive);

  float motionAmount =
    0.0035 + transitionLife * 0.009;

  position +=
    drift *
    motionAmount *
    (0.35 + aSeed.z * 0.65);

  position +=
    proceduralFlow *
    motionAmount *
    0.65;

  /*
   * Hover detects proximity but never moves particles.
   */
  vec2 pointerDelta = position - uPointer;
  pointerDelta.x *= uAspect;

  float pointerDistance = length(pointerDelta);

  pointerFalloff =
    1.0 - smoothstep(
      0.0,
      0.85,
      pointerDistance
    );

  float breathing = sin(
    uTime * 0.42 +
    aSeed.w * 20.0
  );

  vec2 direction = normalize(
    position + vec2(0.0001)
  );

  position +=
    direction *
    breathing *
    0.002 *
    (0.35 + uEnergy * 0.65);

  return position;
}

float getParticleSize() {
  float tierSeed = uMotionActive > 0.5 ? aSizeSeed : aSeed.z;
  float tier = tierSeed < 0.70 ? 0.78 : tierSeed < 0.93 ? 1.12 : 1.58;

  float depthBias =
    0.96 +
    0.18 *
    smoothstep(
      0.18,
      1.05,
      abs(aTarget.y)
    );

  float pulse =
    0.94 +
    0.06 *
    sin(
      uTime * 1.25 +
      aSeed.x * 25.0
    );

  return
    uPointSize *
    uPixelRatio *
    tier *
    depthBias *
    pulse;
}

void setParticleVaryings(float pointerFalloff) {
  vLife =
    0.55 +
    0.45 *
    (
      0.5 +
      0.5 *
      sin(
        uTime * 0.6 +
        aSeed.y * 31.0
      )
    );

  float openingMode = clamp(uOpeningAccent, 0.0, 1.0);
  float hoverStrength = max(uPointerStrength, 0.0) * (1.0 - openingMode);

  vEnergy = clamp(
    0.55 +
    uEnergy * 0.45 +
    pointerFalloff *
      0.35 *
      hoverStrength,
    0.0,
    1.0
  );

  /*
   * Dedicated hover intensity. Disabled for Opening so the new whole-scene
   * parallax can stand on its own without fighting local hover highlights.
   */
  vHover = clamp(
    pointerFalloff * hoverStrength,
    0.0,
    1.0
  );

  // Opening-only apex energy at the throat where the two wave sheets and
  // the main particle stream converge. Uses target-space geometry so the
  // glow stays anchored to the composition.
  float throatX =
    1.0 - smoothstep(0.0, 0.42, abs(aTarget.x - 0.62));
  float throatY =
    1.0 - smoothstep(0.0, 0.28, abs(aTarget.y - 0.01));
  float throatPulse =
    0.84 +
    0.16 *
    sin(
      uTime * 1.22 +
      aSeed.y * 19.0
    );
  vHeroGlow = clamp(throatX * throatY * throatPulse * uOpeningAccent, 0.0, 1.0);
}
`;

/* ============================================================
   CLICK SCATTER — UNCHANGED
============================================================ */

const clickInteraction = `
vec3 applyClickScatter(vec2 clipPosition) {
  if (uClickAge < 0.0 || uClickAge >= 1.4) {
    return vec3(clipPosition, 0.0);
  }

  float t = clamp(uClickAge / 1.4, 0.0, 1.0);

  float envelope =
    sin(t * 3.14159265359) *
    exp(-0.85 * t);

  vec2 delta = vec2(
    (clipPosition.x - uClick.x) * uAspect,
    clipPosition.y - uClick.y
  );

  float distanceFromClick = length(delta);

  float influence =
    1.0 -
    smoothstep(
      0.04,
      0.55,
      distanceFromClick
    );

  float scatterAngle =
    aSeed.x * 6.2831853 +
    aSeed.y * 12.5663706 +
    aSeed.w * 11.31;

  vec2 randomDirection = vec2(
    cos(scatterAngle),
    sin(scatterAngle)
  );

  vec2 radialDirection =
    delta / max(distanceFromClick, 0.0001);

  vec2 scatterDirection = normalize(
    radialDirection * 0.55 +
    randomDirection * 0.85 +
    vec2(0.0001)
  );

  float distance =
    0.33 *
    envelope *
    influence *
    (0.65 + aSeed.z * 0.70);

  vec2 displacement =
    scatterDirection * distance;

  float depthDisplacement =
    (aSeed.y - 0.5) *
    0.40 *
    envelope *
    influence;

  return vec3(
    clipPosition +
      vec2(
        displacement.x / max(0.1, uAspect),
        displacement.y
      ),
    depthDisplacement
  );
}
`;

export const sharedFoundationSpatial = `
uniform vec3 uSpatialPosition;
uniform vec3 uSpatialScale;
uniform mat3 uSpatialRotation;

uniform float uSharedCameraDistance;
uniform vec2 uSharedDepthRange;
uniform float uSharedPerspectiveStrength;

/*
 * Transform a 3D position using the same
 * matrix and scale as the XMB wave.
 */

vec3 linkedSpatialPosition(vec3 position) {
  return
    uSpatialRotation *
    (position * uSpatialScale) +
    uSpatialPosition;
}

/*
 * Remap the original depth interval into
 * the user-selected interval.
 *
 * Defaults:
 * - Minimum Z = -0.85
 * - Maximum Z = 1.15
 *
 * At these defaults, the original depth
 * values are preserved.
 */

float linkedSpatialDepth(float originalZ) {
  float depthScale =
    max(
      0.01,
      uSharedDepthRange.y -
      uSharedDepthRange.x
    ) / 2.0;

  float depthCenter =
    (
      uSharedDepthRange.x +
      uSharedDepthRange.y
    ) * 0.5;

  return clamp(
    (originalZ - 0.15) *
      depthScale +
      depthCenter,

    uSharedDepthRange.x,
    uSharedDepthRange.y
  );
}

/*
 * Shared framing zoom.
 *
 * The original camera distance of 2.65
 * produces a zoom factor of exactly 1.
 */

float linkedSpatialZoom() {
  return
    2.65 /
    max(
      0.45,
      uSharedCameraDistance
    );
}

/*
 * Apply the XMB perspective adjustment
 * in addition to the original particle
 * perspective.
 *
 * A strength of zero preserves the
 * particle system's original projection.
 */

float linkedExtraPerspective(
  float perspective
) {
  return mix(
    1.0,
    perspective,
    clamp(
      uSharedPerspectiveStrength,
      0.0,
      1.0
    )
  );
}
`;

/* ============================================================
   WEBGL2 VERTEX — XYZ
============================================================ */

export const databaseViewTransform = `
uniform vec2 uDatabaseOrbit;
float databaseClipDepth(float z,float camera){
 float d=-z/(camera+3.5);
 return d>.85?.85+.14*(1.0-exp(-max(0.0,d-.85)/.14)):d;
}
vec3 databaseViewPosition(vec3 p) {
 float distantResponse=mix(1.0,.16,smoothstep(3.6,8.0,-p.z));
 float yaw=uDatabaseOrbit.x*distantResponse,pitch=uDatabaseOrbit.y*distantResponse;
 p.z+=1.35; // Orbit the depth of the field, so foreground travel exceeds far parallax.
 p.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*p.xz;
 p.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.yz;
 p.z-=1.35;
 // One smooth tissue field moves cell bodies, roots, terminals and fibers together.
 p*=1.0+.006*sin(uTime*.24);
 p.y+=.008*sin(p.x*1.1+uTime*.27);
 p.z+=.006*sin(p.y*1.7+uTime*.19);
 return p*min(1.0,uAspect/1.35);
}
`;
export const presentationViewTransform = `
float applicationWindHash(float value){return fract(sin(value*127.1+311.7)*43758.5453);}
vec3 applicationBackgroundWind(vec3 position,float clock){
 vec3 wind=vec3(0.0);
 float cell=floor(clock/24.0);
 // Neighboring event windows permit a delayed regional tail to cross a boundary.
 for(int previous=0;previous<2;previous++){
  float event=cell-float(previous);
  if(event<0.0)continue;
  float seed=applicationWindHash(event+7.0);
  if(seed<.19)continue; // quiet windows, not a perpetual oscillation
  float region=.5+.5*sin(position.x*.85+position.z*1.1+seed*6.0);
  float onset=3.0+applicationWindHash(event+31.0)*6.0;
  float duration=8.0+applicationWindHash(event+59.0)*6.0;
  float age=(clock-event*24.0-onset-region*2.8)/duration;
  float envelope=smoothstep(0.0,.38,age)*(1.0-smoothstep(.55,1.0,age));
  float direction=applicationWindHash(event+83.0)<.5?-1.0:1.0;
  float strength=.045+.065*applicationWindHash(event+113.0)+(seed>.88?.035:0.0);
  float spatial=.62+.38*region;
  wind+=vec3(direction,.10*sin(seed*19.0+position.z),.18*cos(seed*13.0+position.x*.4))*strength*spatial*envelope;
 }
 return wind;
}

vec3 presentationViewPosition(vec3 p){return p*min(1.0,uAspect/1.45);}
`;
export const etlViewTransform = `
uniform vec2 uETLSwivel;
vec3 etlViewPosition(vec3 base) {
 vec3 local=base-vec3(.15,0.0,0.0);
 float yaw=.028*sin(uTime*.16)+uETLSwivel.x*.095;
 float pitch=uETLSwivel.y*.045;
 local.yz=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*local.yz;
 local.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*local.xz;
 local*=1.0+.009*sin(uTime*.62+2.0);
 return (local+vec3(.15,0.0,0.0))*min(1.0,uAspect/1.42);
}
`;

export const particleVertexShaderWebGL2 = `#version 300 es
precision highp float;

in vec3 aPosition;
in vec3 aTarget;
in vec4 aSeed;
in vec2 aPresence;
in float aSizeSeed;
in vec4 aNeuralData;
in vec3 aNeuralTangent;

uniform float uMorph;
uniform float uTime;
uniform float uAspect;
uniform float uPointSize;
uniform float uPixelRatio;
uniform float uEnergy;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform float uOpeningAccent;
uniform vec4 uBootEntrance;
uniform vec2 uBootViewport;
uniform float uMotionActive;
uniform float uFlowLife;
uniform float uStarField;
uniform float uChaosExplosions;
uniform vec2 uSculptureMode;
uniform vec4 uStudyWeights;

uniform vec2 uClick;
uniform float uClickAge;

out float vChaosFade;
out float vPresence;
out float vLife;
out float vEnergy;
out float vHover;
out float vHeroGlow;
out vec2 vCinematic;
out vec3 vETLStyle;
out vec3 vPresentation;
out vec4 vNeuralStyle;
out float vNeuralSeed;

${sharedFoundationSpatial}
${etlViewTransform}
${presentationViewTransform}
${databaseViewTransform}
${neuralUniforms}
${neuralMotion}
${vertexMotion}
${clickInteraction}

void main() {
  vETLStyle = vec3(0.0);vPresentation=vec3(0.0);
  vNeuralStyle=vec4(0.0);
  vNeuralSeed=0.0;
  vCinematic = vec2(1.0, 0.0);
  vChaosFade = 1.0;
  vPresence = uMotionActive > 0.5 ? aPresence.x : 1.0;
  // Background stars use the structural particle program and its lighting.
  // Seed-only placement avoids per-frame CPU work or position uploads.
  if (uStarField > 0.5) {
    vPresence = 1.0;
    float depth = aSeed.z;
    vec2 pos = fract(aSeed.xy + vec2(uTime * 0.00016, -uTime * 0.00007) * (0.3 + depth));
    pos += uPointer * vec2(0.004, -0.004) * depth;
    gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.999, 1.0);
    gl_PointSize = (2.4 + depth * 2.3) * uPixelRatio;
    vLife = 0.7 + 0.3 * sin(uTime * (0.25 + depth * 0.25) + aSeed.w);
    vEnergy = 0.35 + depth * 0.4;
    vHover = 0.0;
    vHeroGlow = 0.0;
    return;
  }
  float morph = smoothstep(
    0.0,
    1.0,
    uMorph
  );

  vec3 worldPosition = mix(
    aPosition,
    aTarget,
    morph
  );

  float pointerFalloff = 0.0;

  vec2 position = animateParticle(
    aPosition.xy,
    aTarget.xy,
    pointerFalloff
  );


  /*
   * Preserve the original procedural particle
   * movement before applying linked 3D transforms.
   */

  position = mix(position,worldPosition.xy,clamp(dot(uStudyWeights,vec4(1.0)),0.0,1.0));
  vec3 sculpturePosition = vec3(position, worldPosition.z);
  if (uMotionActive > 0.5 || dot(uStudyWeights,vec4(1.0)) > 0.9999) {
    vec3 base = sculpturePosition;
    for (int m = 0; m < 4; m++) {
      float weight = uStudyWeights[m];
      if (weight <= 0.0) continue;
      if(m == 0){sculpturePosition += (databaseViewPosition(neuralFlowPosition(base,aNeuralTangent,aNeuralData))-base)*weight;continue;}
      if(m == 1){sculpturePosition += (etlViewPosition(base)-base)*weight;continue;}
      vec3 atmosphere=base;
      if(m==3){
        float drift=smoothstep(.65,1.0,weight);
        vec3 water=base;
        // Advect through a broad rounded volume. Curvature follows the current
        // coordinate, so particles rise/recede gently at the corridor ends.
        water.x=mod(base.x+4.6+uTime*(.085+aSeed.w*.072)+.025*sin(uTime*.13+aSeed.x*59.0),9.2)-4.6;
        float oldArc=.38*(sqrt(1.0+pow(base.x/1.75,2.0))-1.0);
        float newArc=.38*(sqrt(1.0+pow(water.x/1.75,2.0))-1.0);
        water.y+=newArc-oldArc+.035*sin(uTime*(.17+aSeed.w*.13)+aSeed.x*41.0)+.025*sin(water.x*.9+uTime*.10+aSeed.y*29.0);
        water.z+=.075*(base.x*base.x-water.x*water.x)+.07*sin(uTime*(.12+aSeed.x*.12)+aSeed.y*37.0);
        // Sparse rolling eddies travel rightward. Smooth envelopes switch them
        // on locally; no attraction, exclusion, accumulation or extra state.
        for(int e=0;e<2;e++){
          float bank=float(e);
          float cycle=uTime/(29.0+bank*8.0)+bank*.47;
          float event=floor(cycle);
          float phase=fract(cycle);
          float gate=smoothstep(.12,.30,phase)*(1.0-smoothstep(.64,.87,phase));
          float center=mix(-2.5,2.7,phase)+.3*sin(event*2.17+bank);
          float region=exp(-pow((water.x-center)/.72,2.0)-pow((base.z+.2+bank*.4)/.65,2.0));
          float angle=phase*6.28318+aSeed.y*1.4+bank*2.1;
          water.y+=.075*gate*region*sin(angle);
          water.z+=.11*gate*region*cos(angle);
        }
        sculpturePosition+=(water-base)*drift;
        continue;
      }
      if(m==2){float drift=smoothstep(.65,1.0,weight);atmosphere+=applicationBackgroundWind(base,uTime)*drift;atmosphere+=vec3(.055*sin(uTime*(.15+aSeed.y*.18)+aSeed.x*61.0),.035*cos(uTime*(.12+aSeed.z*.13)+aSeed.y*53.0),.045*sin(uTime*(.10+aSeed.x*.14)+aSeed.z*47.0))*drift;}
      sculpturePosition += (presentationViewPosition(atmosphere)-base)*weight;
    }
  } else if (uSculptureMode.x > 0.5) {
    float strength = uSculptureMode.y;
    float t = uTime;
    vec3 local = sculpturePosition - vec3(0.15,0.0,0.0);
    float turn = abs(uSculptureMode.x-4.0)<0.1 ? t*0.045 : 0.0;
    float yaw = (turn+0.08*sin(t*0.16) + uPointer.x*0.055)*strength;
    local.xz = mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*local.xz;
    if (abs(uSculptureMode.x-6.0)<0.1) {
      local.y += strength*0.065*sin(local.x*3.8-t*0.6+local.z*2.0);
      local.z += strength*0.035*cos(local.x*4.8-t*0.43);
    }
    local *= 1.0 + strength*0.009*sin(t*0.62+uSculptureMode.x);
    sculpturePosition = (local+vec3(0.15,0.0,0.0))*mix(1.0,min(1.0,uAspect/1.42),strength);
  }
  vec3 spatial = linkedSpatialPosition(sculpturePosition);

  float z = mix(linkedSpatialDepth(spatial.z),spatial.z,clamp(uStudyWeights.x,0.0,1.0));

  float cameraDistance = max(
    0.45,
    uSharedCameraDistance
  );

  float perspective =
    cameraDistance /
    max(
      0.45,
      cameraDistance - z
    );

  /*
   * Shared camera framing and additional
   * perspective adjustment.
   */

  vec2 clipPosition = vec2(
    spatial.x / max(0.001, uAspect),
    spatial.y
  );

  clipPosition *=
    perspective *
    linkedExtraPerspective(perspective) *
    linkedSpatialZoom();

  /*
   * Preserve the original click-scatter behavior.
   */

  vec3 scatter = applyClickScatter(
    clipPosition
  );

  float scatteredZ = clamp(
    z + scatter.z,
    mix(uSharedDepthRange.x,-12.0,clamp(uStudyWeights.x,0.0,1.0)),
    uSharedDepthRange.y
  );

  float scatteredPerspective =
    cameraDistance /
    max(
      0.45,
      cameraDistance - scatteredZ
    );

  /*
   * Preserve the perspective compensation
   * used by the original click effect.
   */

  clipPosition = scatter.xy * (
    (
      scatteredPerspective *
      linkedExtraPerspective(
        scatteredPerspective
      )
    ) /
    (
      perspective *
      linkedExtraPerspective(
        perspective
      )
    )
  );

  gl_Position = vec4(
    clipPosition,
    mix(-scatteredZ / (cameraDistance+3.5*clamp(uStudyWeights.x,0.0,1.0)),databaseClipDepth(scatteredZ,cameraDistance),clamp(uStudyWeights.x,0.0,1.0)),
    1.0
  );

  gl_PointSize =
    getParticleSize() *
    scatteredPerspective *
    linkedSpatialZoom();

  // D2.4: light follows the actual transformed camera depth, including scatter.
  // Keep existing projection/point sizes and all procedural motion untouched.
  // Studies already have depth lighting; avoid applying a second full-strength grade.
  float studyLight = uMotionActive > 0.5
    ? dot(uStudyWeights, vec4(1.0))
    : (uSculptureMode.x > 0.5 ? uSculptureMode.y : 0.0);
  float finishStrength = 1.0 - 0.45 * clamp(studyLight, 0.0, 1.0);
  finishStrength *= 1.0 - 0.20 * clamp(uOpeningAccent, 0.0, 1.0);
  float cameraDepth = smoothstep(-0.85, 1.15, scatteredZ);
  vCinematic = vec2(
    mix(1.0, mix(0.76, 1.12, cameraDepth), finishStrength),
    finishStrength * mix(0.65, 1.0, cameraDepth)
  );

  // Opening only: hover must test the final projected particle position.
  // UnityWebGLScene supplies uPointer relative to the translated canvas
  // bounding rect, so both hover and DOM parallax share screen coordinates.
  // The original hover calculation stays untouched for every other scene.
  vec2 finalPointerDelta = gl_Position.xy - uPointer;
  finalPointerDelta.x *= uAspect;
  float projectedPointerFalloff = 1.0 - smoothstep(
    0.0,
    0.85,
    length(finalPointerDelta)
  );
  pointerFalloff = mix(
    pointerFalloff,
    projectedPointerFalloff,
    clamp(max(max(uOpeningAccent, uChaosExplosions),uStudyWeights.w), 0.0, 1.0)
  );

  setParticleVaryings(pointerFalloff);
  if(uStudyWeights.w>0.0){
    float edge=smoothstep(-4.6,-3.9,sculpturePosition.x)*(1.0-smoothstep(3.9,4.6,sculpturePosition.x));
    vPresence*=mix(1.0,edge,smoothstep(.65,1.0,uStudyWeights.w));
  }
  if (uMotionActive > 0.5 || dot(uStudyWeights,vec4(1.0)) > 0.9999) {
    float baseLife = vLife;
    float sizeScale = 1.0;
    for (int m = 0; m < 4; m++) {
      float weight = uStudyWeights[m];
      if (weight <= 0.0) continue;
      if(m==3)continue; // Keep the site's standard native sprite/hover/click material.
      float mode = m == 3 ? 6.0 : float(m + 1);
      float depthLight = smoothstep(-0.8,0.75,sculpturePosition.z);
      if(m == 0) {
        float role=aNeuralData.z,grain=aNeuralData.w;
        float signal=neuralLivingSignal(aNeuralData)*smoothstep(.78,1.0,weight);
        float extreme=smoothstep(3.6,8.0,-sculpturePosition.z);
        depthLight=smoothstep(-3.0,.65,sculpturePosition.z)-extreme;
        vNeuralStyle=vec4(depthLight,signal,role,1.0);vNeuralSeed=grain;
        float size=role<.5?3.15:role<1.5?2.95:role<2.5?2.35:role<3.5?4.0:2.8;
        size*=grain>.983?1.35:grain<.24?.82:1.0;
        gl_PointSize=mix(gl_PointSize,size*uPixelRatio*(uPointSize/2.1)*mix(.72,1.16,max(0.0,depthLight))*clamp(perspective,mix(.70,.28,extreme),1.30),weight);
        vLife+=weight*((.35+.5*depthLight)-baseLife);
        continue;
      }
      if(m == 1) {
        int slot = gl_VertexID % 100;
        float material = slot < 58 ? 1.0 : slot < 78 ? 2.0 : slot < 92 ? 3.0 : slot < 97 ? 4.0 : 5.0;
        vETLStyle = vec3(material, smoothstep(0.05,0.55,sculpturePosition.z), depthLight);
        float glint = pow(0.5+0.5*sin(uTime*.61+aSeed.x*41.0),18.0)*step(.975,aSizeSeed);
        vLife += weight*((.18+depthLight*.64)-baseLife);
        vEnergy += weight*glint*.18;
        // Actual raster diameter, not a brightness-only correction. Preserve
        // the authored size control while keeping Auto/1x structural pixels legible.
        float diameter = material < 1.5 ? 2.65 : material < 2.5 ? 3.0 : material < 3.5 ? 1.65 : material < 4.5 ? 3.15 : 2.7;
        // Stable seed tiers: fine detail, structural grains, rare depth accents.
        // No reseeding, extra particles, or CPU animation work.
        float grain = aSizeSeed < .28 ? .78 : aSizeSeed < .965 ? 1.08 : 1.48;
        if(material > 2.5 && material < 3.5) grain = min(grain,1.08);
        float pixels = diameter*uPixelRatio*(uPointSize/2.1)*mix(.90,1.13,depthLight)*grain;
        float oldSize = gl_PointSize;
        gl_PointSize = mix(oldSize,pixels*(1.0+glint*.22),weight);
        continue;
      }
      float tip=m==2&&gl_VertexID%100<3?1.0:0.0;
      float crest=m==3?smoothstep(-.1,.60,sculpturePosition.y):0.0;
      vPresentation=vec3(tip,depthLight,crest);
      float grain=aSizeSeed<.7?1.0:aSizeSeed<.98?1.30:1.65;
      float pixels=(m==2?2.65+tip*2.3:3.0+crest*.55)*grain*uPixelRatio;
      gl_PointSize=mix(gl_PointSize,pixels*clamp(perspective,.65,1.3),weight);
      vLife+=weight*(.65-baseLife);
    }
    gl_PointSize *= sizeScale;
  } else if (uSculptureMode.x > 0.5) {
    float depthLight = smoothstep(-0.8,0.75,sculpturePosition.z);
    float signal = pow(0.5+0.5*sin(sculpturePosition.x*6.0+sculpturePosition.y*4.0+
      sculpturePosition.z*5.0-uTime*(1.15+uSculptureMode.x*.10)),14.0);
    vChaosFade *= mix(1.0,0.50+0.47*depthLight+signal*0.38,uSculptureMode.y);
    vLife = mix(vLife,0.28+0.62*depthLight+signal*.1,uSculptureMode.y);
    gl_PointSize *= mix(1.0,0.72+depthLight*.38+signal*.16,uSculptureMode.y);
  }
  // D3.4: stable three-scale hierarchy; blend on the existing Chaos weight.
  // Other chapters execute their identical D2.4 material at zero weight.
  float chaosClass = aSizeSeed;
  float basinSize = chaosClass < 0.68 ? 0.64 : (chaosClass < 0.965 ? 1.04 : 1.58);
  float basinLight = chaosClass < 0.68 ? 0.72 : (chaosClass < 0.965 ? 0.94 : 1.12);
  gl_PointSize *= mix(1.0, basinSize, uChaosExplosions);
  vChaosFade *= mix(1.0, basinLight, uChaosExplosions);
  int role = gl_VertexID % 100;
  if (uChaosExplosions > 0.0 && role >= ${CHAOS_FLOW.shellEnd}) {
    bool tail = role < ${CHAOS_FLOW.tailEnd};
    float speed = tail ? (${CHAOS_FLOW.tailSpeed} + aSeed.y * ${CHAOS_FLOW.tailVariation})
                       : (${CHAOS_FLOW.foldSpeed} + aSeed.y * ${CHAOS_FLOW.foldVariation.toFixed(3)});
    float front = float((gl_VertexID / 100) % 3);
    float offset = front < 0.5 ? 0.0 : front < 1.5 ? 0.32 : 0.71;
    float age = tail ? fract(aSeed.x + uTime * speed) : fract(uTime * ${CHAOS_FLOW.foldSpeed} + offset);
    float fade = smoothstep(0.0, 0.035, age) * (1.0 - smoothstep(0.52, 1.0, age));
    float side = float((gl_VertexID / 100) % 4) * 1.7;
    float surge = 0.5 + 0.5 * sin(uTime * 0.77 - age * 5.0 + side)
      * sin(uTime * 0.31 - age * 2.0 + side * 0.7);
    fade *= tail ? (0.78 + 0.38 * pow(surge, 3.0)) : ((aSeed.y > 0.76 ? 0.62 : 1.20) * (1.0-age*0.25));
    vChaosFade *= mix(1.0, fade, uChaosExplosions);
    gl_PointSize *= mix(1.0, tail ? (0.98 - age * 0.24) : (aSeed.y > 0.76 ? 0.72 : 1.02-age*0.12), uChaosExplosions);
  }
  if(uBootEntrance.x>2.5){
    vPresence*=smoothstep(0.0,1.0,uBootEntrance.y);
  }else if(uBootEntrance.x>.5){
    bool restoreVortex=uBootEntrance.x>1.5;
    float unfold=restoreVortex?0.0:smoothstep(0.0,1.0,uBootEntrance.y);
    float angle=aSeed.x*6.2831853+uBootEntrance.z*(.13+aSeed.z*.16);
    float radius=(.38+.12*aSeed.y+.015*sin(angle*3.0+aSeed.z*18.0))*min(1.0,uAspect*1.6);
    // Disjoint identities add an ethereal counter-orbit; the original ring
    // keeps its exact radius, phase, density and particle-size distribution.
    bool comet=aSeed.w>.87&&aSeed.w<.935;
    float cometPresence=0.0;
    if(comet){
      float second=step(.72,aSeed.x);
      float tail=pow(aSeed.y,.8)*mix(1.50,.82,second);
      float head=-uBootEntrance.z*.24-.08*sin(uBootEntrance.z*.14)+second*2.9;
      angle=head+tail;
      radius=(.545+.012*sin(head*.7+tail*1.4)+.018*(aSeed.z-.5))*min(1.0,uAspect*1.6);
      cometPresence=smoothstep(.87,.882,aSeed.w)*(1.0-smoothstep(.924,.935,aSeed.w))*pow(1.0-aSeed.y,1.6)*.82;
    }
    vec3 vortex=vec3(cos(angle)*radius/uAspect,sin(angle)*radius+uBootViewport.y,.0);
    // Keep the loader centered in the visible viewport without resizing the
    // authored native canvas at the end of entry (including short viewports).
    vortex.x*=uBootViewport.x;
    vortex.y=1.0-(1.0-vortex.y)*uBootViewport.x;
    // The same native identities continuously unfold into their authored pose.
    vec3 bridge=mix(vortex,gl_Position.xyz,unfold);
    float curl=sin(unfold*3.14159265)*(.06+aSeed.z*.10);
    bridge.xy+=curl*vec2(cos(angle),sin(angle))/vec2(uAspect,1.0);
    gl_Position=vec4(bridge,1.0);
    float waitingPresence=smoothstep(.94,.98,aSeed.w)+cometPresence;
    vPresence=mix(waitingPresence,vPresence,smoothstep(.12,.86,unfold));
    gl_PointSize=mix((1.4+aSizeSeed*1.8)*uPixelRatio,gl_PointSize,unfold);
    vChaosFade=mix(.65+.30*sin(aSeed.x*41.0+uBootEntrance.z*.35),vChaosFade,unfold);
    if(comet)gl_PointSize=mix((1.15+aSizeSeed*1.15)*uPixelRatio,gl_PointSize,unfold);
    vHover*=unfold;vHeroGlow*=unfold;
    if(restoreVortex){
      vPresence=waitingPresence*(1.0-smoothstep(0.0,1.0,uBootEntrance.y));
      vNeuralStyle=vec4(0.0);vETLStyle=vec3(0.0);vPresentation=vec3(0.0);
    }
    if(uBootEntrance.w>.5&&!restoreVortex){
      // Reduced motion: a quiet crossfade, no outward travel or spiral.
      float fadeOut=1.0-smoothstep(0.0,.45,unfold);
      float fadeIn=smoothstep(.45,1.0,unfold);
      if(unfold<.45){gl_Position=vec4(vortex,1.0);vPresence=waitingPresence*fadeOut;}
      else {gl_Position=vec4(clipPosition,mix(-scatteredZ/(cameraDistance+3.5*clamp(uStudyWeights.x,0.0,1.0)),databaseClipDepth(scatteredZ,cameraDistance),clamp(uStudyWeights.x,0.0,1.0)),1.0);vPresence=fadeIn;}
    }
  }
}
`;

/* ============================================================
   SHARED FRAGMENT LIGHTING
============================================================ */

const fragmentLighting = `
vec4 shadeParticle() {
  vec2 centered = gl_PointCoord - vec2(0.5);

  float distanceSquared = dot(centered, centered);

  if (distanceSquared > 0.25) {
    discard;
  }

  float distanceFromCenter =
    sqrt(distanceSquared) * 2.0;

  float halo =
    1.0 -
    smoothstep(
      0.15,
      1.0,
      distanceFromCenter
    );

  float core =
    1.0 -
    smoothstep(
      0.0,
      0.42,
      distanceFromCenter
    );

  // Slightly tighten the halo shoulder; retain its original radius and glow control.
  // A small neutral core lift separates luminous centers from their colored halos.
  halo = mix(halo, halo * halo, 0.18 * vCinematic.y);

  vec3 color = mix(
    uColor,
    uAccentColor,
    clamp(vEnergy * 0.55, 0.0, 1.0)
  );

  /*
   * HOVER ILLUMINATION
   *
   * A dedicated intensity gradient adds a luminous
   * warm highlight without changing particle position,
   * shape, or point size.
   */
  float hover = smoothstep(
    0.0,
    1.0,
    vHover
  );

  vec3 hoverColor = mix(
    uAccentColor,
    vec3(1.0, 0.91, 0.77),
    0.65
  );

  color = mix(
    color,
    hoverColor,
    hover * 0.90
  );

  /*
   * Slightly brighten the central core so nearby
   * particles appear illuminated rather than simply recolored.
   */
  color = mix(
    color,
    vec3(1.0, 0.96, 0.88),
    core * hover * 0.30
  );

  float apexGlow = clamp(vHeroGlow, 0.0, 1.0);
  float apexPulse =
    0.86 +
    0.14 *
    sin(
      vLife * 6.2831853
    );

  color = mix(
    color,
    vec3(0.82, 0.95, 1.0),
    apexGlow * 0.28 * apexPulse
  );

  color = mix(
    color,
    vec3(0.98, 0.99, 1.0),
    core * apexGlow * 0.16
  );

  color = mix(color, vec3(1.0), core * 0.16 * vCinematic.y);

  float alpha =
    (
      halo * 0.42 * uGlow +
      core * 0.78
    ) *
    uOpacity *
    (
      0.78 +
      vLife * 0.22
    );

  alpha *= vCinematic.x;
  alpha *= 0.82 + vEnergy * 0.32;
  alpha *= 1.0 + apexGlow * 0.22;

  /*
   * Increase luminous intensity around the cursor.
   * The existing sprite/halo shape remains untouched.
   */
  alpha *= 1.0 + hover * 1.75;

  return vec4(
      color * uBrightness,
      clamp(alpha, 0.0, 1.0)
    );
}
`;

/* ============================================================
   WEBGL2 FRAGMENT
============================================================ */

export const particleFragmentShaderWebGL2 = `#version 300 es
precision highp float;

uniform vec3 uColor;
uniform vec3 uAccentColor;
uniform float uOpacity;
uniform float uBrightness;
uniform float uGlow;
uniform float uStarField;
uniform vec4 uStudyWeights;
uniform float uChaosExplosions;

in float vChaosFade;
in float vPresence;
in float vLife;
in float vEnergy;
in float vHover;
in float vHeroGlow;
in vec2 vCinematic;
in vec3 vETLStyle;
in vec3 vPresentation;
in vec4 vNeuralStyle;
in float vNeuralSeed;

out vec4 outColor;

${fragmentLighting}
${neuralRaster}

void main() {
  outColor = shadeParticle();
  outColor.a *= vChaosFade * vPresence;
  if (uChaosExplosions > 0.0 && uStarField < 0.5) {
    float coreLight = 1.0 - smoothstep(0.05, 0.42, length(gl_PointCoord - vec2(0.5)) * 2.0);
    vec3 basinHue = mix(uColor * 0.78, uAccentColor, vEnergy);
    basinHue = mix(basinHue, mix(uAccentColor, vec3(1.0), 0.80), coreLight);
    outColor.rgb = mix(outColor.rgb, basinHue * uBrightness, uChaosExplosions);
  }
  if(uStudyWeights.x>0.0 && uStarField<.5){
    vec4 neural=neuralParticle(gl_PointCoord,uColor,uAccentColor,uBrightness,uOpacity,
      vNeuralStyle.x,vNeuralStyle.y,vNeuralStyle.z,vNeuralSeed);
    neural.a*=vPresence;
    outColor=mix(outColor,neural,uStudyWeights.x);
  }
  float presentationWeight=clamp(uStudyWeights.z,0.0,1.0);
  if(presentationWeight>0.0&&uStarField<.5){
    float r=length(gl_PointCoord-.5)*2.0,core=1.0-smoothstep(.05,.55,r),body=1.0-smoothstep(.20,1.0,r);
    vec3 hue=mix(uColor,uAccentColor,.18+.55*vPresentation.y);
    hue=mix(hue,vec3(.96,.95,1.0),core*(.15+.6*vPresentation.x+.18*vPresentation.z));
    float alpha=(body*.88+core*.35)*uOpacity*mix(.6,1.0,vPresentation.y)*vPresence;
    // Application filaments own the settled silhouette; native targets remain intact for morphing.
    // Moderate Application-only atmospheric lift; keep the filament hierarchy.
    float appSettled=smoothstep(.65,1.0,uStudyWeights.z);
    alpha*=1.0-.76*appSettled;
    hue*=1.0+appSettled*.22*(.5+.5*vPresentation.y);
    outColor=mix(outColor,vec4(hue*uBrightness,alpha),presentationWeight);
  }
  if (uStudyWeights.y > 0.0 && uStarField < 0.5) {
    float radius = length(gl_PointCoord-vec2(.5))*2.0;
    float core = 1.0-smoothstep(.05,.48,radius);
    float body = 1.0-smoothstep(.25,1.0,radius);
    float material = vETLStyle.x;
    float strength = material < 1.5 ? .87 : material < 2.5 ? .98 : material < 3.5 ? .60 : material < 4.5 ? .92 : .86;
    vec3 hue = mix(uColor,uAccentColor,.10+vETLStyle.y*.72);
    hue = mix(hue,vec3(.97,.97,1.0),core*(material>1.5&&material<2.5?.24:.08));
    float depth = mix(.70,1.0,vETLStyle.z);
    float conduit = step(3.5,material)*(1.0-step(4.5,material));
    float halo = exp(-radius*radius*4.8)*(1.0-smoothstep(.75,1.0,radius));
    float profile = mix(body,body*.86+halo*.22,conduit);
    hue = mix(hue,vec3(.97,.97,1.0),conduit*core*.16);
    float alpha = clamp(profile*strength*uOpacity*depth*vPresence,0.0,1.0);
    outColor.rgb = mix(outColor.rgb,hue*uBrightness*1.12,uStudyWeights.y);
    outColor.a = mix(outColor.a,alpha,uStudyWeights.y);
  }
  if (uStarField > 0.5) {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float core = 1.0 - smoothstep(0.12, 0.55, r);
    outColor.rgb = mix(outColor.rgb, vec3(0.96, 0.99, 1.0), core);
    outColor.a = clamp(outColor.a * 1.65, 0.0, 1.0);
  }
}
`;

/* ============================================================
   WEBGL1 FALLBACK
============================================================ */

export const particleVertexShaderWebGL1 = `
precision highp float;

attribute vec2 aPosition;
attribute vec2 aTarget;
attribute vec4 aSeed;
attribute vec2 aPresence;
attribute float aSizeSeed;

uniform float uMorph;
uniform float uTime;
uniform float uAspect;
uniform float uPointSize;
uniform float uPixelRatio;
uniform float uEnergy;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform float uOpeningAccent;
uniform vec4 uBootEntrance;
uniform vec2 uBootViewport;
uniform float uMotionActive;
uniform float uFlowLife;

uniform vec2 uClick;
uniform float uClickAge;

varying float vLife;
varying float vEnergy;
varying float vHover;
varying float vHeroGlow;
varying vec2 vCinematic;

${vertexMotion}
${clickInteraction}

void main() {
  vCinematic = vec2(1.0, 0.65);
  float pointerFalloff = 0.0;

  vec2 position = animateParticle(
    aPosition,
    aTarget,
    pointerFalloff
  );

  vec2 clipPosition = position;
  clipPosition.x /= max(0.001, uAspect);

  vec3 scatter = applyClickScatter(clipPosition);

  gl_Position = vec4(
    scatter.xy,
    0.0,
    1.0
  );

  gl_PointSize = getParticleSize();

  setParticleVaryings(pointerFalloff);
}
`;

export const particleFragmentShaderWebGL1 = `
precision highp float;

uniform vec3 uColor;
uniform vec3 uAccentColor;
uniform float uOpacity;
uniform float uBrightness;
uniform float uGlow;

varying float vLife;
varying float vEnergy;
varying float vHover;
varying float vHeroGlow;
varying vec2 vCinematic;

${fragmentLighting}

void main() {
  gl_FragColor = shadeParticle();
}
`;

/* ============================================================
   DEFAULT PARTICLE UNIFORMS
============================================================ */

export const PARTICLE_UNIFORMS = {
  morph: 0,
  time: 0,
  aspect: 1,
  pointSize: 1.8,
  pixelRatio: 1,
  energy: 0.5,

  pointer: [0, 0],
  pointerStrength: 1,

  click: [0, 0],
  clickAge: -1,

  color: [
    0.0275,
    0.3686,
    0.6667,
  ],

  accentColor: [
    0.9569,
    0.4667,
    0.2078,
  ],

  opacity: 0.9,
};
