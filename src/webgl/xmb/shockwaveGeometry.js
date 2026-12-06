// Authored target inside the original reverse-spline morph shader. The live
// spline displacement, original mesh, camera, appearance and morph weights stay active.
export const SHOCKWAVE_GLSL = `
vec3 morphShockwave(vec3 spline, vec2 uv, float time) {
  float t = time * uLivingMotion.y;
  float h = abs(uv.x);
  float taper = pow(1.0-smoothstep(0.24,1.0,h), 2.0);
  float throat = 0.36 + 0.64*smoothstep(0.0,0.23,h);
  float phase = h*15.0-t*3.8+uShockLayer*1.9;
  float surge = pow(0.5+0.5*sin(h*9.0-t*2.2), 5.0);
  float motion = uLivingMotion.x * (0.055*sin(phase+uv.y*1.3)
    + uLivingMotion.z*0.014*sin(phase*1.9-uv.y*3.2)
    + uLivingMotion.w*0.028*surge*sin(phase*.63));
  float across = (spline.y*0.38 + uv.y*(0.068+uShockLayer*0.018)
    + motion + (uShockLayer-1.0)*0.033) * taper * throat;
  vec2 q = uShockAxis.xy + uShockAxis.zw*(uv.x*uShockRadius*1.62)
    + vec2(-uShockAxis.w,uShockAxis.z)*across*uShockRadius;
  return vec3(q.x/uAspect,q.y,(spline.z*0.14+(uShockLayer-1.0)*0.035)*taper);
}
`;
