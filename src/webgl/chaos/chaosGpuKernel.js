// Chaos motion: compute the original local-space Chaos XYZ into a GPU buffer.
// The approved particle material, draw order and camera shader are not edited.
import { SUPERNOVA, TAU } from './supernovaGeometry.js';
import { CHAOS_VIEW } from './chaosPerspective.js';
import { SHOCK_ANCHOR, SHOCK_X, SHOCK_Y } from './shockwaveAxis.js';
import { CHAOS_FLOW } from '../particles/particleChaosExplosion.js';

const f = value => Number.isInteger(value) ? value + '.0' : String(value);
export function chaosGpuKernel() {
const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 aEdge;
layout(location=1) in float aOrigin;
layout(location=2) in vec4 aSeed;
uniform float uEpochTime;
uniform int uExplosions;
uniform highp sampler2D uJetAges;
uniform vec3 uFrontAge, uFrontSine;
uniform vec4 uPhaseA, uPhaseB;
uniform vec4 uView; // screen centre XY, basin radius, basin spread
uniform vec4 uAngles; // cos/sin elevation, cos/sin yaw
uniform vec3 uOrigin, uScale;
uniform mat3 uInverseRotation;
uniform vec4 uCamera; // distance, depth min/max, perspective strength
uniform vec2 uDepthMap; // scale, centre
out vec3 vPosition;
const float TAU = ${f(TAU)};
const float PI = ${f(Math.PI)};
const vec2 AXIS = vec2(${f(SUPERNOVA.axisX)}, ${f(SUPERNOVA.axisY)});
float radiusAt(float a) {
  float fingerprint = 1.0 + .045*sin(a*3.0+.34) + .026*cos(a*5.0-.61)
    + .014*sin(a*8.0+1.18) + .008*cos(a*13.0-.27);
  float instability = .010*sin(a*11.0+uPhaseA.x) + .006*cos(a*17.0+uPhaseA.y)
    + .004*sin(a*23.0+uPhaseA.z);
  return (fingerprint+instability)*(1.0+uPhaseB.w+.004*cos(uPhaseA.w+a*2.0));
}
float reliefAt(float a) {
  return (.19*sin(a-.58)+.085*sin(a*3.0+.91)+.045*cos(a*5.0-.34)+.05*sin(uPhaseB.x+a*4.0))*.38;
}
vec3 sourceLocal(vec2 xy, float relief) {
  vec2 r = xy/AXIS;
  float radius2 = dot(r,r);
  float recess = radius2 >= .98*.98 ? 0.0 : 1.0-smoothstep(.12,.98,sqrt(radius2));
  float h = relief*1.05-${f(CHAOS_VIEW.cavityDrop)}*recess;
  float across = xy.x*uAngles.z-xy.y*uAngles.w;
  float distance = xy.x*uAngles.w+xy.y*uAngles.z;
  float depth = distance*uAngles.x+h*uAngles.y;
  float perspective = ${f(CHAOS_VIEW.focalDistance)}/(${f(CHAOS_VIEW.focalDistance)}-depth);
  vec2 projected = uView.xy+vec2(across,h*uAngles.x-distance*uAngles.y)*(uView.z*uView.w*perspective);
  float spatialZ = uOrigin.z+depth*uView.z*.65;
  float clipZ = clamp((spatialZ-.15)*uDepthMap.x+uDepthMap.y,uCamera.y,uCamera.z);
  float p = uCamera.x/max(.45,uCamera.x-clipZ);
  float combined = p*(1.0+(p-1.0)*uCamera.w)*(2.65/uCamera.x);
  return (uInverseRotation*vec3(projected/combined-uOrigin.xy,spatialZ-uOrigin.z))/uScale;
}
void main() {
  int role = gl_VertexID % 100;
  int block = gl_VertexID / 100;
  vec2 xy;
  float relief;
  if (uExplosions == 0 || role < ${CHAOS_FLOW.shellEnd}) {
    float a = mod(aOrigin + uEpochTime*aEdge.x, TAU);
    float shelf = aEdge.y + .018*sin(uPhaseB.y+aEdge.z);
    xy = vec2(cos(a),sin(a))*AXIS*(radiusAt(a)*shelf);
    relief = reliefAt(a)+aEdge.w;
  } else if (role < ${CHAOS_FLOW.tailEnd}) {
    int arm = block%4;
    int j = block*${CHAOS_FLOW.tailEnd - CHAOS_FLOW.shellEnd} + role-${CHAOS_FLOW.shellEnd};
    float age = texelFetch(uJetAges, ivec2(j%1024,j/1024),0).r;
    float a = (arm<2 ? PI+${f(SHOCK_ANCHOR)} : ${f(SHOCK_ANCHOR)})-.16*(1.0-smoothstep(0.0,.28,age));
    float travel = max(0.0,(age-.20)/.80);
    float distance = travel*(.43+aSeed.y*.080);
    vec2 direction = vec2(${f(SHOCK_X)},${f(SHOCK_Y)})*(arm<2 ? -1.0 : 1.0);
    float phase = aSeed.z*TAU+travel*4.5-uPhaseB.y;
    float width = (.012+sin(PI*travel)*.022+travel*.012)*sqrt(aSeed.w);
    float sideways = (arm%2==0 ? 1.0 : -1.0)*pow(travel,1.15)*.078+sin(phase)*width;
    xy = vec2(cos(a),sin(a))*AXIS*(radiusAt(a)*1.048)+vec2(
      direction.x*distance-direction.y*sideways,-direction.y*distance-direction.x*sideways);
    relief = reliefAt(a)+cos(phase)*width*2.0;
  } else {
    int layer = block%3;
    float age = uFrontAge[layer];
    float arc = aSeed.z*TAU;
    float wave = sin(arc*7.0+uPhaseB.z+float(layer)*1.8);
    float peeling = max(0.0,(aSeed.y-.76)/.24);
    float a = arc+wave*age*(.014+peeling*.12);
    float lift = .70-age*.98+wave*.024*uFrontSine[layer]
      +(aSeed.w-.5)*(.035+age*.025)+peeling*.11*uFrontSine[layer];
    xy = vec2(cos(a),sin(a))*AXIS*(radiusAt(a)*(1.048+lift));
    relief = reliefAt(a)+wave*age*.06+(aSeed.w-.5)*.04;
  }
  vPosition = sourceLocal(xy,relief);
  gl_Position = vec4(0.0,0.0,0.0,1.0);
  gl_PointSize = 1.0;
}
`;
const fragment = `#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0.0); }
`;
return { vertex, fragment };
}
