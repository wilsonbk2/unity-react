import { sampleScenePalette } from '../../presentation/scenePalettes.js';
import { getPresentation } from '../../presentation/preferences.js';

// Sparse measurements of the *actual* native vertex program. No approximate
// wave formula, timers that invent crests, CPU texture readback or second RAF.
const NX = 37, NZ = 25, COUNT = NX * NZ, STRIDE = 16;
function shader(gl, type, source) {
  const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const error = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(error);
  }
  return s;
}
export function createCrestSpray(gl, canvas, waveProgram) {
  const vs = shader(gl, gl.VERTEX_SHADER, `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPosition;
  layout(location=1) in vec3 aStyle;
  uniform float uAspect,uCamera,uPerspective,uOcean,uPixel;
  uniform vec2 uDepth;
  out float vAlpha,vTone;
  void main(){
    float z=clamp((aPosition.z-.15)*(uDepth.y-uDepth.x)*.5+(uDepth.x+uDepth.y)*.5,uDepth.x,uDepth.y);
    if(uOcean>.5)z=aPosition.z;
    float perspective=uCamera/max(.45,uCamera-z);
    float factor=uOcean>.5?perspective:mix(1.,perspective,uPerspective);
    gl_Position=vec4(vec2(aPosition.x/uAspect,aPosition.y)*factor*2.65/max(.45,uCamera),
      uOcean>.5?-z/(uCamera+abs(z)):-z/uCamera,1.);
    gl_PointSize=clamp(aStyle.x*uPixel*sqrt(max(.1,factor)),1.,5.5*uPixel);
    vAlpha=aStyle.y;vTone=aStyle.z;
  }`);
  const fs = shader(gl, gl.FRAGMENT_SHADER, `#version 300 es
  precision highp float;
  uniform vec3 uPrimary,uHighlight;
  in float vAlpha,vTone;
  out vec4 color;
  void main(){
    float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;
    float body=(.62*exp(-r*r*5.)+.36*exp(-r*r*1.8))*(1.-smoothstep(.72,1.,r));
    vec3 tint=mix(uPrimary,uHighlight,vTone);
    color=vec4(mix(tint,vec3(1.),.25*exp(-r*r*10.)),vAlpha*body);
  }`);
  const program = gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs);
  gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const uniforms = Object.fromEntries(['Aspect','Camera','Perspective','Ocean','Pixel','Depth','Primary','Highlight']
    .map(name=>[name,gl.getUniformLocation(program,'u'+name)]));
  const coordinates = new Float32Array(COUNT*2);
  for(let z=0;z<NZ;z++)for(let x=0;x<NX;x++){
    const i=(z*NX+x)*2;coordinates[i]=-1+2*x/(NX-1);coordinates[i+1]=-1+2*z/(NZ-1);
  }
  const sampleVAO=gl.createVertexArray(),sampleBuffer=gl.createBuffer();
  gl.bindVertexArray(sampleVAO);gl.bindBuffer(gl.ARRAY_BUFFER,sampleBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,coordinates,gl.STATIC_DRAW);
  const location=gl.getAttribLocation(waveProgram,'aPos');
  gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
  const feedback=gl.createTransformFeedback(),banks=new Map();
  const stats={samples:0,events:0,emitted:0,active:0,maximumActive:0,invalid:0,travelled:0,descending:0,eventsByDepth:{},leftward:0,rightward:0,forward:0,backward:0};
  function bank(distance){
    if(banks.has(distance))return banks.get(distance);
    const cap=distance===0?4000:distance===1.7?1400:distance===3.8?450:250;
    const b={cap,cursor:0,particles:new Float32Array(cap*STRIDE),vertices:new Float32Array(cap*6),
      sample:new Float32Array(COUNT*4),previous:new Float32Array(COUNT*4),older:new Float32Array(COUNT*4),
      cooldown:new Float32Array(COUNT),history:0,previousTime:0,nextEligible:0,lastCapture:-Infinity,lastEvent:-Infinity,lastFrame:0,
      output:gl.createBuffer(),vao:gl.createVertexArray(),buffer:gl.createBuffer(),fence:null};
    gl.bindBuffer(gl.ARRAY_BUFFER,b.output);gl.bufferData(gl.ARRAY_BUFFER,COUNT*16,gl.STREAM_READ);
    gl.bindVertexArray(b.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,b.vertices.byteLength,gl.DYNAMIC_DRAW);
    for(let a=0;a<2;a++){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,a*12);}
    gl.bindVertexArray(null);banks.set(distance,b);return b;
  }
  function projected(x,y,z,transform,ocean){
    const camera=transform.cameraDistance,lo=Math.min(transform.minZ,transform.maxZ),hi=Math.max(transform.minZ,transform.maxZ);
    if(!ocean)z=Math.max(lo,Math.min(hi,(z-.15)*(hi-lo)*.5+(lo+hi)*.5));
    const perspective=camera/Math.max(.45,camera-z);
    const factor=(ocean?perspective:1+(perspective-1)*transform.perspectiveStrength)*2.65/Math.max(.45,camera);
    return [x/(canvas.width/Math.max(1,canvas.height))*factor,y*factor];
  }
  function arrivals(b,now,distance,transform){
    stats.samples++;
    const a=b.previous,old=b.older,current=b.sample;
    const candidates=[];
    let lowest=Infinity,highest=-Infinity;
    for(let i=3;i<a.length;i+=4){lowest=Math.min(lowest,a[i]);highest=Math.max(highest,a[i]);}
    const crestThreshold=lowest+(highest-lowest)*.70;
    if(b.history>=2)for(let z=1;z<NZ-1;z++)for(let x=1;x<NX-1;x++){
      const i=z*NX+x,k=i*4,h=a[k+3];
      // Both conditions are required: a local spatial crest and an upward
      // motion turning downward. Static elevated corridor walls cannot fire.
      const spatial=h>a[k-4+3]&&h>=a[k+4+3]&&h>a[k-NX*4+3]&&h>=a[k+NX*4+3];
      const rising=h-old[k+3],falling=current[k+3]-h;
      if(spatial&&h>crestThreshold&&rising>.000015&&falling<=0&&now>b.cooldown[i]){
        const screen=projected(a[k],a[k+1],a[k+2],transform,distance!==0);
        if(Math.abs(screen[0])<.96&&screen[1]>-.80&&screen[1]<.78)candidates.push({i,k,h});
      }
    }
    // Only the highest measured crest in a local event gets spray. A shared
    // patch cooldown prevents a ridge releasing identical sprays everywhere.
    candidates.sort((a,b)=>b.h-a.h);
    if(candidates.length&&now>=b.nextEligible){
      const {i,k}=candidates[0];
      const finite=Number.isFinite(a[k]+a[k+1]+a[k+2]);
      if(finite){
        const performanceMode=getPresentation().resolvedQuality==='performance';
        const strength=Math.max(.35,Math.min(1,(a[k+3]-crestThreshold)/Math.max(.001,highest-crestThreshold)));
        // Larger and smaller releases are still born only at measured crest arrivals.
        b.nextEligible=now+.35+Math.random()*.7;
        // Quiet crests and weaker peaks need not release spray. The next event
        // still requires a fresh native crest arrival, never a scheduled timer.
        if(Math.random()>(.38+strength*.48)){
          b.cooldown[i]=now+.9+Math.random();
          b.older.set(a);a.set(current);b.previousTime=now;b.history++;return;
        }
        const secondary=Math.random()<.40;
        const count=Math.round((distance===0?(performanceMode?180:320):distance===1.7?(performanceMode?60:110):distance===3.8?(performanceMode?24:45):(performanceMode?12:24))
          *(.65+strength*.55)*(secondary?.42:1)*(.85+Math.random()*.30));
        const tx=[a[k+4]-a[k-4],a[k+5]-a[k-3],a[k+6]-a[k-2]];
        const tz=[a[k+NX*4]-a[k-NX*4],a[k+NX*4+1]-a[k-NX*4+1],a[k+NX*4+2]-a[k-NX*4+2]];
        const normal=[tx[1]*tz[2]-tx[2]*tz[1],tx[2]*tz[0]-tx[0]*tz[2],tx[0]*tz[1]-tx[1]*tz[0]];
        const length=Math.hypot(...normal)||1,sign=normal[1]<0?-1:1;
        for(let d=0;d<3;d++)normal[d]=normal[d]/length*sign;
        const interval=Math.max(.05,now-b.previousTime)*2;
        const crestVelocity=[0,1,2].map(d=>Math.max(-.25,Math.min(.25,(current[k+d]-old[k+d])/interval)));
        // One local fan per release. Adjacent droplets share its direction;
        // different crests can throw left/right and toward/away from the viewer.
        let fan=Math.atan2(normal[2]*.10+crestVelocity[2],normal[0]*.10+crestVelocity[0]);
        fan+=(Math.random()-.5)*2.4;
        if(Math.random()<.28)fan+=Math.PI;
        const deepScale=distance>1.7?.65:1;
        let emitted=0;
        for(let n=0;n<count;n++){
          // Never overwrite a living droplet: capacity is fixed and gracefully capped.
          let j=-1;
          for(let attempt=0;attempt<b.cap;attempt++){
            const slot=(b.cursor++%b.cap)*STRIDE;
            if(b.particles[slot+6]<=0){j=slot;break;}
          }
          if(j<0)break;
          const r=Math.random(),large=r>.988,medium=r>.85;
          const speed=(.13+Math.random()*.15)*(.85+strength*.25)*deepScale;
          const direction=fan+(Math.random()-.5)*.9,reach=(.10+Math.random()*.15)*deepScale;
          for(let d=0;d<3;d++){
            b.particles[j+d]=a[k+d]+(Math.random()-.5)*.018;
            b.particles[j+13+d]=b.particles[j+d];
          }
          b.particles[j+3]=Math.cos(direction)*reach+crestVelocity[0]*.18;
          b.particles[j+4]=speed+normal[1]*.035+Math.random()*.035;
          b.particles[j+5]=Math.sin(direction)*reach+crestVelocity[2]*.18;
          b.particles[j+6]=(large?1.7:2.4)+Math.random()*(large?1.5:2.5);
          b.particles[j+7]=b.particles[j+6];
          b.particles[j+8]=Math.random()*1000;
          b.particles[j+9]=(large?3.2+Math.random()*.7:medium?2.0+Math.random()*.6:1.25+Math.random()*.65)*(distance>1.7?.8:1);
          b.particles[j+10]=.65+Math.random()*.24;
          b.particles[j+11]=.25+Math.random()*.20; // air drag
          b.particles[j+12]=large?.15:.07+Math.random()*.05; // heavier drops fall earlier
          if(b.particles[j+3]<0)stats.leftward++;else stats.rightward++;
          if(b.particles[j+5]>0)stats.forward++;else stats.backward++;
          emitted++;
        }
        stats.events++;stats.emitted+=emitted;b.lastEvent=now;
        stats.eventsByDepth[distance]=(stats.eventsByDepth[distance]||0)+1;
        b.nextEligible=now+(distance===0?.8:distance===1.7?1.5:2.8)+Math.random()*(distance===0?2.6:distance===1.7?3.8:5.0);
        const cx=i%NX,cz=Math.floor(i/NX);
        for(let z=Math.max(0,cz-3);z<=Math.min(NZ-1,cz+3);z++)for(let x=Math.max(0,cx-4);x<=Math.min(NX-1,cx+4);x++)b.cooldown[z*NX+x]=now+1.8+Math.random()*1.6;
      }else stats.invalid++;
    }
    b.older.set(a);a.set(current);b.previousTime=now;b.history++;
  }
  return {
    // Invoked directly after a wave surface, with that exact program/uniforms.
    render(time,options,transform){
      const distance=options.oceanDistance??0;
      if(![0,1.7,3.8,6.5].includes(distance))return;
      const b=bank(distance),now=performance.now()/1000;
      const elapsed=b.lastFrame?now-b.lastFrame:0;b.lastFrame=now;
      if(options.reducedMotion||elapsed>2.0){
        b.particles.fill(0);b.history=0;
        if(b.fence){gl.deleteSync(b.fence);b.fence=null;}
        if(options.reducedMotion)return;
      }
      const dt=Math.min(.5,elapsed);
      if(b.fence){
        const status=gl.clientWaitSync(b.fence,0,0);
        if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED){
          gl.bindBuffer(gl.COPY_READ_BUFFER,b.output);gl.getBufferSubData(gl.COPY_READ_BUFFER,0,b.sample);
          gl.bindBuffer(gl.COPY_READ_BUFFER,null);gl.deleteSync(b.fence);b.fence=null;arrivals(b,now,distance,transform);
        }
      }
      if(!b.fence&&now-b.lastCapture>.10){
        // No forced finish/readPixels: consume only a completed GPU sample on
        // a later existing frame, leaving the wave simulation untouched.
        gl.bindVertexArray(sampleVAO);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,b.output);
        gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,0,COUNT);gl.endTransformFeedback();gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
        b.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);b.lastCapture=now;
      }
      let count=0,travelled=0,descending=0;
      for(let i=0;i<b.cap;i++){
        const j=i*STRIDE;if(b.particles[j+6]<=0)continue;
        b.particles[j+6]-=elapsed;if(b.particles[j+6]<=0)continue;
        const life=b.particles[j+6]/b.particles[j+7],age=b.particles[j+7]-b.particles[j+6];
        const seed=b.particles[j+8],diffusion=Math.min(1,age*.65);
        // Integrate world-space momentum, never resample the wave for released drops.
        // Bounded substeps keep drag/gravity smooth at lower frame rates.
        const steps=Math.max(1,Math.ceil(dt/.025)),step=dt/steps;
        for(let n=0;n<steps;n++){
          const t=age-dt+n*step;
          const drag=Math.exp(-b.particles[j+11]*step);
          b.particles[j+3]=(b.particles[j+3]+(Math.sin(seed+t*.8)*.018)*diffusion*step)*drag;
          b.particles[j+4]=(b.particles[j+4]-b.particles[j+12]*step)*drag;
          b.particles[j+5]=(b.particles[j+5]+Math.cos(seed*1.7+t*.63)*.018*diffusion*step)*drag;
          for(let d=0;d<3;d++)b.particles[j+d]+=b.particles[j+3+d]*step;
        }
        if(Math.hypot(b.particles[j]-b.particles[j+13],b.particles[j+1]-b.particles[j+14],b.particles[j+2]-b.particles[j+15])>.25)travelled++;
        if(b.particles[j+4]<0)descending++;
        const v=count++*6;
        b.vertices[v]=b.particles[j];b.vertices[v+1]=b.particles[j+1];b.vertices[v+2]=b.particles[j+2];
        const shimmer=.83+.09*Math.sin(seed+age*(.7+(seed%1)*.6));
        const glint=Math.pow(Math.max(0,Math.sin(seed*2.3+age*(.8+(seed%1)*.5))),4)*.12;
        const dissolve=Math.min(1,life/.60); // final 60% dissolves smoothly
        const fade=dissolve*dissolve*(3-2*dissolve);
        b.vertices[v+3]=b.particles[j+9]*(1+.09*glint);
        b.vertices[v+4]=Math.min(1,age/(.22+(seed%1)*.38))*fade*b.particles[j+10]*(shimmer+glint)*(distance===0?1.15:distance===1.7?.68:distance===3.8?.48:.32);
        b.vertices[v+5]=.50+(seed%1)*.48;
      }
      b.travelled=travelled;b.descending=descending;
      stats.travelled=Array.from(banks.values()).reduce((sum,b)=>sum+(b.travelled||0),0);
      stats.descending=Array.from(banks.values()).reduce((sum,b)=>sum+(b.descending||0),0);
      b.active=count;
      stats.active=Array.from(banks.values()).reduce((sum,b)=>sum+(b.active||0),0);
      stats.maximumActive=Math.max(stats.maximumActive,stats.active);
      if(count){
        gl.useProgram(program);gl.bindVertexArray(b.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,b.vertices.subarray(0,count*6));
        const palette=sampleScenePalette('ecosystem').colors;
        gl.uniform3fv(uniforms.Primary,palette.primary);gl.uniform3fv(uniforms.Highlight,palette.highlight);
        gl.uniform1f(uniforms.Aspect,canvas.width/Math.max(1,canvas.height));
        gl.uniform1f(uniforms.Camera,transform.cameraDistance);
        gl.uniform1f(uniforms.Perspective,transform.perspectiveStrength);
        gl.uniform1f(uniforms.Ocean,options.oceanSurface?1:0);
        gl.uniform1f(uniforms.Pixel,canvas.width/Math.max(1,canvas.clientWidth));
        gl.uniform2f(uniforms.Depth,Math.min(transform.minZ,transform.maxZ),Math.max(transform.minZ,transform.maxZ));
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.drawArrays(gl.POINTS,0,count);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.bindVertexArray(null);
    },
    getStats:()=>({...stats,banks:banks.size}),
    destroy(){
      for(const b of banks.values()){
        if(b.fence)gl.deleteSync(b.fence);gl.deleteBuffer(b.output);gl.deleteBuffer(b.buffer);gl.deleteVertexArray(b.vao);
      }
      gl.deleteBuffer(sampleBuffer);gl.deleteVertexArray(sampleVAO);gl.deleteTransformFeedback(feedback);gl.deleteProgram(program);
      banks.clear();
    },
  };
}
