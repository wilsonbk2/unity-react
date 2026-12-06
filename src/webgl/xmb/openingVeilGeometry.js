/** An authored geometry option inside the original XMB spline program.
 * Classic/helix/torus/fold remain available unchanged when this option is off.
 * The approved veil intentionally uses its own ripples at full strength.
 */
import { openingGLSL as g } from '../../scenes/openingArt.js';
export const OPENING_VEIL_GLSL = `
vec3 applyOpeningVeil(vec3 p, vec2 uv, float time, float aspect, float side, float amount) {
  if (amount > 0.0001) {
           float h = clamp((uv.x + 1.0)*0.5, 0.0, 1.0);
           float across = uv.y;
           float s = smoothstep(${g.approachStart}, ${g.approachEnd}, h);
           float throat = exp(-pow((h - ${g.throatU})/${g.throatWidth}, 2.0));
           float separation = ${g.separation} + ${g.separationGrowth} * s + ${g.throatGap} * throat;
           float center = ${g.centerY} + ${g.centerAmplitude} * sin(3.14159265*h*${g.centerFrequency}) - ${g.entryDrop}*smoothstep(0.0,${g.entryEnd},h);
           float broad = (0.18 + 0.34 * smoothstep(0.16, 0.96, h));
           float ripple = 0.044 * sin(13.5*h - time*0.58 + across*1.7);
           float fine = 0.018 * sin(26.0*h + across*5.6 - time*0.92);
           float fold = (across*across) * 0.10 * sin(6.0*h - time*0.24);
           float endCurl = pow(1.0-smoothstep(0.0,0.23,h),2.0) *
             (0.14*sin(across*2.5 + time*0.58) + 0.12*across);
           float faceYaw = side * across * (0.18 + 0.08*sin(3.14159265*h));
           float depthTilt = across * (0.42 + 0.14*sin(3.14159265*h)) +
             side * 0.07 * sin(6.2831853*h + time*0.15);
           vec3 authored = vec3(
             (${g.waveStartX} + ${g.waveLength}*h + faceYaw + 0.04*throat) / max(0.5,aspect),
             center + side*(separation + across*broad + ripple + fine + fold + endCurl),
             side*0.16 + depthTilt + 0.09*sin(h*11.0 - time*.34 + across*2.8) +
               0.03*throat*sin(time*.8)
           );
           p = mix(p, authored, clamp(amount, 0.0, 1.0));
         }

  return p;
}
`;
