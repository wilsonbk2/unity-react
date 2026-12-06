import { MAX_NEURAL_PULSES } from './neuralSignals.js';
import { NEURAL_NODES,NEURAL_EDGES,neuralTerminalAxis,NEURAL_NODE_CAPACITY,NEURAL_ROUTE_RESOLUTION,NEURAL_ROUTE_LENGTH,NEURAL_ROUTE_STARTS } from './databaseNetwork.js';
const number=x=>Number(x).toFixed(8);
const cells=NEURAL_NODES.map(n=>`vec4(${n.p.map(number).join(',')},${number(n.kind==='terminal'?-n.radius:n.radius)})`).join(',');
const terminalAxes=NEURAL_NODES.map((n,id)=>`vec3(${neuralTerminalAxis(id).map(number).join(',')})`).join(',');
const ends=NEURAL_EDGES.map(e=>`ivec2(${e.a},${e.b})`).join(',');
export const neuralUniforms=`
uniform vec4 uNeuralPulses[${MAX_NEURAL_PULSES}];
uniform float uNeuralNodes[${NEURAL_NODE_CAPACITY}],uNeuralNodeAges[${NEURAL_NODE_CAPACITY}];
float neuralNodeLight(int id,float fill){
 float age=uNeuralNodeAges[clamp(id,0,${NEURAL_NODE_CAPACITY-1})];
 return uNeuralNodes[id]*(1.0-exp(-max(0.0,age-fill*.18)*12.0));
}
float neuralSignal(vec4 data){
 if(data.x<0.0){
  float interior=1.0-smoothstep(.28,.78,data.y);
  float mask=data.z>3.5&&data.z<4.5?.56:interior*interior;
  return neuralNodeLight(clamp(int(-data.x-1.0),0,${NEURAL_NODE_CAPACITY-1}),data.y)*mask;
 }
 float light=0.0;
 for(int i=0;i<${MAX_NEURAL_PULSES};i++){
  vec4 pulse=uNeuralPulses[i];
  if(abs(pulse.x-data.x)<.1&&pulse.w>0.0){
   float d=abs(data.y-pulse.y)/max(.001,pulse.z);light+=exp(-d*d*2.2)*pulse.w;
  }
 }
 return min(1.4,light);
}
`;
export const neuralMotion=`
uniform highp sampler2D uNeuralPaths;
const vec4 neuralCells[${NEURAL_NODES.length}]=vec4[${NEURAL_NODES.length}](${cells});
const ivec2 neuralEnds[${NEURAL_EDGES.length}]=ivec2[${NEURAL_EDGES.length}](${ends});
const vec3 neuralTerminalAxes[${NEURAL_NODES.length}]=vec3[${NEURAL_NODES.length}](${terminalAxes});
vec3 neuralBody(int id,vec3 parameter,float time){
 vec4 cell=neuralCells[id];bool terminal=cell.w<0.0;
 float az=parameter.x+time*(terminal?.11:.18)*(1.0+.12*sin(float(id))),cz=parameter.y;
 cz=clamp(cz+.12*(sin(time*.34+parameter.x)-sin(parameter.x))*(1.0-cz*cz),-.9999,.9999);
 float sn=sqrt(max(0.0,1.0-cz*cz)),lobe=.62;
 if(terminal)lobe=1.0+.055*sin(az*3.0+cz*2.0);
 else for(int k=0;k<5;k++){
  float angle=6.283185307*float(k)/5.0+.22+float(id)*.19+.08*sin(float(k)*1.6+float(id));
  lobe+=(.91+.10*sin(float(id)+float(k)*1.7))*pow(max(0.0,cos(az-angle)),20.0)*pow(sn,1.5);
 }
 float fill=parameter.z;
 // Circulation changes radial depth as well as azimuth, never dispersing the tissue.
 fill*=1.0+.045*(sin(time*.37+az*2.0)-sin(parameter.x*2.0))*(1.0-fill);
 if(terminal){
  vec3 axis=neuralTerminalAxes[id],normal=normalize(vec3(-axis.y,axis.x,0.0)),binormal=cross(axis,normal);
  float axial=cos(az)*sn,swelling=.62+.38*clamp((axial+.8)/1.3,0.0,1.0);
  return cell.xyz+abs(cell.w)*fill*(axis*(axial*1.38-.18)+normal*sin(az)*sn*swelling+binormal*cz*swelling*.91);
 }
 float r=abs(cell.w)*fill*lobe;
 vec3 local=vec3(cos(az)*sn*r*(terminal?1.15:1.07),sin(az)*sn*r*.92,cz*abs(cell.w)*fill*(terminal?.90:.53));
 float yaw=terminal?-.10:.32*sin(float(id)*.9),pitch=terminal?.08:.30*cos(float(id)*.7);
 local.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*local.xz;
 local.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*local.yz;
 return cell.xyz+local;
}
vec4 neuralPath(float edge,float t){
 float at=clamp(t,0.0,1.0)*256.0;int k=min(255,int(floor(at)));
 return mix(texelFetch(uNeuralPaths,ivec2(k,int(edge)),0),texelFetch(uNeuralPaths,ivec2(k+1,int(edge)),0),at-float(k));
}
vec3 neuralFiberPoint(float edge,float t,vec3 parameter){
 vec4 p=neuralPath(edge,t);vec3 q=neuralPath(edge,min(1.0,t+.002)).xyz;
 if(t>.998)q=2.0*p.xyz-neuralPath(edge,max(0.0,t-.002)).xyz;
 float at=clamp(t,0.0,1.0)*256.0;int k=min(255,int(floor(at)));
 vec3 N=normalize(mix(texelFetch(uNeuralPaths,ivec2(k+257,int(edge)),0).xyz,texelFetch(uNeuralPaths,ivec2(k+258,int(edge)),0).xyz,at-float(k)));
 vec3 dir=normalize(q-p.xyz),B=cross(dir,N);
 return p.xyz+(N*cos(parameter.x)+B*sin(parameter.x))*p.w*parameter.y;
}
const float neuralRouteStarts[${NEURAL_EDGES.length}]=float[${NEURAL_EDGES.length}](${NEURAL_ROUTE_STARTS.map(number).join(',')});
vec4 neuralRouteTexel(int sampleIndex,int field){
 int index=(${NEURAL_EDGES.length}*514)+sampleIndex*3+field;
 return texelFetch(uNeuralPaths,ivec2(index%514,index/514),0);
}
const float neuralLengths[${NEURAL_EDGES.length}]=float[${NEURAL_EDGES.length}](${NEURAL_EDGES.map(e=>number(e.length)).join(',')});
float neuralRouteAt(vec4 data,float time){
 return fract((neuralRouteStarts[int(data.x)]+data.y*neuralLengths[int(data.x)]+time*(.14+.045*data.w))/${number(NEURAL_ROUTE_LENGTH)})*${number(NEURAL_ROUTE_RESOLUTION)};
}
vec3 neuralRoutePoint(vec4 data,vec3 parameter,float time){
 float at=neuralRouteAt(data,time);int k=int(floor(at));float f=fract(at);
 vec4 p=mix(neuralRouteTexel(k,0),neuralRouteTexel(k+1,0),f);
 vec3 N=normalize(mix(neuralRouteTexel(k,1).xyz,neuralRouteTexel(k+1,1).xyz,f));
 vec3 direction=normalize(neuralRouteTexel(k+1,0).xyz-neuralRouteTexel(k,0).xyz+vec3(.0000001));
 return p.xyz+(N*cos(parameter.x)+cross(direction,N)*sin(parameter.x))*p.w*parameter.y;
}
vec3 neuralFlowPosition(vec3 p,vec3 parameter,vec4 data){
 if(data.x<0.0){int id=clamp(int(-data.x-1.0),0,${NEURAL_NODES.length-1});return p+neuralBody(id,parameter,uTime)-neuralBody(id,parameter,0.0);}
 if(data.z<.5){
  return p+neuralRoutePoint(data,parameter,uTime)-neuralFiberPoint(data.x,data.y,parameter);
 }
 return p;
}
float neuralLivingSignal(vec4 data){
 if(data.x<0.0)return neuralSignal(data);
 if(data.z<.5){
  float at=neuralRouteAt(data,uTime);int k=int(floor(at));
  vec4 info=neuralRouteTexel(k,1);data.x=info.w;data.y=neuralRouteTexel(k,2).x;
 }
 float light=neuralSignal(data);
 ivec2 ends=neuralEnds[int(data.x)];
 light+=.045*(neuralNodeLight(ends.x,.9)*exp(-data.y*10.0)+neuralNodeLight(ends.y,.9)*exp(-(1.0-data.y)*10.0));
 return min(1.4,light);
}
`;
export const neuralRaster=`
vec4 neuralParticle(vec2 coord,vec3 primary,vec3 secondary,float brightness,float opacity,float depth,float signal,float role,float seed){
 float extreme=max(0.0,-depth);depth=max(0.0,depth);
 float r=length(coord-vec2(.5))*2.0;
 float farSoft=1.0-smoothstep(.05,.30,depth);
 float core=1.0-smoothstep(.02,mix(.48,.62,smoothstep(.85,1.0,depth)),r),body=1.0-smoothstep(.16,1.0,r);
 core=mix(core,exp(-r*r*10.0)*(1.0-smoothstep(.75,1.0,r)),min(.8,farSoft*.30+extreme*.5));
 vec3 color=mix(primary,secondary,.08+.68*smoothstep(.42,.82,seed)+.08*(1.0-depth));
 color=pow(max(color,vec3(.001)),vec3(1.35));
 color=mix(color,vec3(.95,.96,1.0),core*(.10+signal*.48));
 float tissue=role>1.5&&role<2.5?.52:role>2.5&&role<3.5?.65:role>.5?.60:.90;
 float alpha=(body*.72+core*.16)*tissue*mix(.46,1.0,depth)*opacity;
 return vec4(color*brightness*(1.03+signal*.90),min(.95,alpha*(1.0+signal*.55))*mix(1.0,.50,extreme));
}
`;
