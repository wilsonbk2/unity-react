/** Original authentic XMB point-sparkle falloff, shared without changing its shape. */
export const XMB_SPARKLE_PROFILE_GLSL=`
float xmbSparkleProfile(vec2 pointCoord){
 vec2 c=pointCoord*2.0-1.0;
 float d=dot(c,c);
 if(d>1.0)discard;
 return (1.0-d)*(1.0-d);
}
`;
