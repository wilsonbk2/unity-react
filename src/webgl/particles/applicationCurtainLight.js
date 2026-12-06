/** Four independent lighting bodies; rear geometry follows its associated inner curtain.
 * Uses the existing scene clock. No timer, theme subscription or animation loop. */
export class CurtainLighting {
 constructor(seed=0x61c2026){
  this.seed=seed>>>0;this.next=2;this.lastTime=null;this.previousGroup=-1;this.events=0;
  this.from=new Float32Array([0,1,1,2,2,0,0,2]);this.to=this.from.slice();
  this.motion=new Float32Array(16);for(let i=0;i<4;i++){this.motion[i*4]=-1000;this.motion[i*4+1]=8;this.motion[i*4+2]=1;}
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 update(time,reduced=false){
  if(this.lastTime===null){this.next=time+2;this.lastTime=time;}
  // A suspended tab/scene does not replay a burst of missed events.
  if(time<this.lastTime||time-this.lastTime>3){for(let i=0;i<4;i++)this.motion[i*4]=time-(this.lastTime-this.motion[i*4]);this.next=time+3+this.random()*5;}
  this.lastTime=time;
  if(reduced){for(let i=0;i<4;i++){this.from.set(this.to.subarray(i*2,i*2+2),i*2);this.motion[i*4+3]=0;}this.next=time+10;return;}
  for(let i=0;i<4;i++)if(this.motion[i*4+3]&&time>=this.motion[i*4]+this.motion[i*4+1]){this.from.set(this.to.subarray(i*2,i*2+2),i*2);this.motion[i*4+3]=0;}
  if(time<this.next)return;
  const candidates=[];for(let i=0;i<4;i++)if(!this.motion[i*4+3]&&i!==this.previousGroup)candidates.push(i);
  if(!candidates.length){this.next=time+2;return;}
  const group=candidates[Math.floor(this.random()*candidates.length)],o=group*2,m=group*4;
  let a=Math.floor(this.random()*3),b=Math.floor(this.random()*3);
  if(a===this.from[o]&&b===this.from[o+1])a=(a+1+Math.floor(this.random()*2))%3;
  this.to[o]=a;this.to[o+1]=b;
  this.motion[m]=time;this.motion[m+1]=7+this.random()*4;this.motion[m+2]=this.random()<.5?1:-1;this.motion[m+3]=1;
  this.next=time+this.motion[m+1]+3+this.random()*7;this.previousGroup=group;this.events++;
 }
}
