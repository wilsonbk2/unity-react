/** Database-only view offset; all native draw batches consume the same value. */
export class DatabaseOrbit {
 constructor(){this.value=new Float32Array(2);this.velocity=new Float32Array(2);this.last=null;this.previous=[0,0];this.lastMove=-Infinity;}
 update(pointer,time,reduced=false,active=true){
  const dt=this.last===null?0:Math.max(0,Math.min(.05,time-this.last));this.last=time;
  if(Math.hypot(pointer[0]-this.previous[0],pointer[1]-this.previous[1])>.001)this.lastMove=time;
  this.previous[0]=pointer[0];this.previous[1]=pointer[1];
  const activity=active?Math.exp(-Math.max(0,time-this.lastMove-1.4)*.55):0;
  for(let j=0;j<2;j++){
   if(reduced){this.value[j]=this.velocity[j]=0;continue;}
   const target=Math.max(-1,Math.min(1,pointer[j]))*(j===0?.139626:.069813)*activity;
   this.velocity[j]+=((target-this.value[j])*12-this.velocity[j]*7)*dt;
   this.value[j]+=this.velocity[j]*dt;
  }return this.value;
 }
}
