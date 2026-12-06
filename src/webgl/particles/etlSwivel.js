/** View-only damping: angular speed stays well below the 64s axial turn.
 * Never writes the renderer clock or the existing axial transform. */
export class ETLSwivel {
 constructor(){this.value=new Float32Array(2);this.velocity=new Float32Array(2);this.previous=[0,0];this.lastMove=-Infinity;this.lastTime=null;}
 update(pointer,time,reduced=false,active=true){
  const dt=this.lastTime===null?0:Math.max(0,Math.min(.05,time-this.lastTime));this.lastTime=time;
  if(Math.hypot(pointer[0]-this.previous[0],pointer[1]-this.previous[1])>.0015)this.lastMove=time;
  this.previous[0]=pointer[0];this.previous[1]=pointer[1];
  const activity=active?Math.exp(-Math.max(0,time-this.lastMove-.35)*1.25):0;
  for(let j=0;j<2;j++){
   if(reduced){this.value[j]=this.velocity[j]=0;continue;}
   const target=Math.max(-1,Math.min(1,pointer[j]))*activity;
   const acceleration=(target-this.value[j])*9-this.velocity[j]*6;
   // The old first-order offset could temporarily counterrotate the sculpture.
   // Limits: yaw <= .027 rad/s, pitch <= .013 rad/s; axial stays .098 rad/s.
   this.velocity[j]=Math.max(-.28,Math.min(.28,this.velocity[j]+acceleration*dt));
   this.value[j]=Math.max(-1,Math.min(1,this.value[j]+this.velocity[j]*dt));
  }
  return this.value;
 }
}
