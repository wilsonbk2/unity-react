/** Ecosystem-only parameters for the existing authentic spline surface program. */
export const ECOSYSTEM_OCEAN_GLSL = `
vec3 ecosystemCorridor(vec3 p,float distance){
 // A single rounded cross-section. asinh has positive lateral derivative for
 // every input, including live XMB overshoot; it cannot fold a wall back.
 float spread=1.0+distance*.14;
 float center=.045*sin(distance*.43+.4);
 float across=(p.x-distance*.12)/spread-center;
 float radius=.50+.025*sin(distance*.51+.7);
 float u=across/radius;
 float root=sqrt(1.0+u*u);
 float lateral=sign(u)*radius*log(abs(u)+root);
 // Smooth asymmetry, with no floor/shoulder seam or centre height step.
 float side=smoothstep(-.25,.25,across);
 float height=mix(1.20,1.48,side)+.05*sin(distance*.37);
 p.x=(lateral+center)*spread+distance*.12;
 p.y+=height*(root-1.0)-.24;
 return p;
}

vec3 ecosystemOcean(vec3 spline,vec2 uv,float time,float aspect,float layer,float distance){
 // Only receding copies opt into this projection adapter. No authored crest,
 // crescent or replacement geometry: retain the live native spline unchanged.
 float x=spline.x*(1.0+distance*.14)+distance*.12;
 // World-space field axes, not an image roll: across the view the surface
 // descends while receding; successive banks continue farther right and back.
 // Native displacement rides on this plane without replacing its curvature.
 return vec3(x,spline.y-x*.17-distance*.035,spline.z-distance-x*.30);
}
`;

/** Shared simulation, overlapping receding waves with native curvature. The hero is the final draw. */
export const ecosystemSurfaces = [10,6.5,3.8,1.7].map((distance,i)=>({
 id:'ecosystem-distance-'+i, geometry:'fold',
 transform:{positionX:0,positionY:-.28,positionZ:0,
   rotationX:6,rotationY:-5,rotationZ:-3,
   scaleX:2.2,scaleY:.74+i*.07,scaleZ:1.15,
   minZ:-30,maxZ:2},
 options:{oceanCorridor:true,oceanSurface:true,oceanLayer:1,oceanDistance:distance,layerVisibility:.20+i*.08,colorOnly:i>0},
 timeOffset:i*1.9,
})).concat([{
 id:'evolution-spline',geometry:'fold',
 // Exact existing near-field spline path; its original transform comes from
 // the host, not the distant-layer projection adapter.
 options:{oceanCorridor:true,colorOnly:true},
}]);
