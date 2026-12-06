import { NEURAL_NODE_CAPACITY,NEURAL_EDGES,NEURAL_NODES,NEURAL_ADJACENCY,neuralHash,SYNAPSES } from './databaseNetwork.js';
export const MAX_NEURAL_PULSES=8;
// Shortest connected routes to each transmitting terminal, built once.
const synapticRoutes=SYNAPSES.map(g=>{
 const distances=NEURAL_NODES.map(()=>Infinity),next=NEURAL_NODES.map(()=>-1),done=new Set();distances[g.aNode]=0;
 for(let k=0;k<NEURAL_NODES.length;k++){
  let node=-1;for(let i=0;i<distances.length;i++)if(!done.has(i)&&(node<0||distances[i]<distances[node]))node=i;
  if(node<0||!Number.isFinite(distances[node]))break;done.add(node);
  for(const id of NEURAL_ADJACENCY[node]){const e=NEURAL_EDGES[id];if(e.kind==='gap')continue;const other=e.a===node?e.b:e.a,d=distances[node]+e.length;if(d<distances[other]){distances[other]=d;next[other]=id;}}
 }return next;
});
/** Graph events, charge/arc/transfer phases and ember travel share native time. */
export class NeuralSignals {
 constructor(){this.pulses=new Float32Array(MAX_NEURAL_PULSES*4);this.nodes=new Float32Array(NEURAL_NODE_CAPACITY);this.nodeAges=new Float32Array(NEURAL_NODE_CAPACITY);this.flights=[];this.pending=[];this.last=-Infinity;this.sequence=0;this.nextSource=0;this.sourceCount=0;this.arrivals=new Float64Array(NEURAL_NODE_CAPACITY).fill(-Infinity);this.strength=new Float32Array(NEURAL_NODE_CAPACITY);this.history=[];this.gaps=SYNAPSES.map(()=>null);}
 random(){return neuralHash(this.sequence++,77);}
 record(type,time,edge,node){this.history.push({type,time,edge,node});if(this.history.length>128)this.history.shift();}
 launch(edge,from,time,energy,hops,goal=-1){
  if(hops<0)return;
  const priority=goal>=0||NEURAL_EDGES[edge].kind==='gap'||NEURAL_NODES[from].kind==='terminal';
  if(this.flights.length>=MAX_NEURAL_PULSES||(!priority&&this.flights.length>=MAX_NEURAL_PULSES-2)){
   if(priority&&this.pending.length<16)this.pending.push({time:time+.08,edge,from,energy,hops,goal});
   return;
  }
  const e=NEURAL_EDGES[edge],to=e.a===from?e.b:e.a,gapIndex=SYNAPSES.findIndex(g=>g.edge===edge);
  const duration=e.kind==='gap'?.56+this.random()*.20:e.length/(.44+this.random()*.30);
  this.flights.push({edge,from,to,start:time,end:time+duration,energy,hops,goal});
  if(gapIndex>=0){const g=this.gaps[gapIndex];if(g){g.dischargeStart=time;g.dischargeEnd=time+duration;g.afterEnd=time+duration+.65;}}
  this.record(e.kind==='gap'?'gap-start':'launch',time,edge,from);
 }
 route(node,incoming,time,energy,hops,goal=-1){
  // A completed gap crossing always transfers into its receiving branch,
  // even when the original packet has reached its ordinary routing-hop limit.
  if(NEURAL_EDGES[incoming]?.kind==='gap'&&NEURAL_NODES[node].kind==='terminal'){hops=Math.max(1,hops);energy=Math.max(.30,energy);}
  if(hops<=0||energy<.20)return;
  const options=NEURAL_ADJACENCY[node].filter(e=>e!==incoming);if(!options.length)return;
  const guided=goal>=0?synapticRoutes[goal][node]:-1;
  const gap=options.find(id=>NEURAL_EDGES[id].kind==='gap'),pick=gap??(options.includes(guided)?guided:options[Math.floor(this.random()*options.length)]);
  let delay=.30+.12*this.random();
  if(gap!==undefined){
   const index=SYNAPSES.findIndex(g=>g.edge===gap),previous=this.gaps[index];
   if(previous&&time<Math.max(previous.afterEnd,previous.arrival+(index===0?4.5:12)))return; // Local refractory interval, never overlapping charges.
   delay=.42+.18*this.random();const e=NEURAL_EDGES[gap];
   this.gaps[index]={edge:gap,from:node,to:e.a===node?e.b:e.a,arrival:time,chargeEnd:time+delay,dischargeStart:Infinity,dischargeEnd:Infinity,afterEnd:Infinity,energy,seed:Math.floor(this.random()*100000)};
   this.record('charge',time,gap,node);
  }else if(NEURAL_NODES[node].kind==='terminal')delay=.18;
  this.pending.push({time:time+delay,edge:pick,from:node,energy:energy*.90,hops:hops-1,goal:gap===undefined?goal:-1});
  if(goal<0&&gap===undefined&&options.length>2&&this.random()<.22){const other=options.find(id=>id!==pick);this.pending.push({time:time+.50,edge:other,from:node,energy:energy*.60,hops:hops-1});}
 }
 update(time,reduced=false){
  if(time===this.last&&!reduced)return;
  if(time<this.last||time-this.last>8){this.flights.length=0;this.pending.length=0;this.gaps.fill(null);this.arrivals.fill(-Infinity);this.nextSource=time+.3;this.sourceCount=0;this.last=time;}
  if(reduced){this.pulses.fill(0);this.nodes.fill(0);this.nodeAges.fill(0);this.gaps.fill(null);this.last=time;return;}
  let steps=0;
  while(steps++<96){
   let eventTime=this.nextSource,type='source',index=-1;
   for(let i=0;i<this.flights.length;i++)if(this.flights[i].end<eventTime){eventTime=this.flights[i].end;type='arrival';index=i;}
   for(let i=0;i<this.pending.length;i++)if(this.pending[i].time<eventTime){eventTime=this.pending[i].time;type='depart';index=i;}
   if(eventTime>time)break;
   if(type==='arrival'){
    const f=this.flights.splice(index,1)[0];this.arrivals[f.to]=f.end;this.strength[f.to]=f.energy;this.record('arrival',f.end,f.edge,f.to);this.route(f.to,f.edge,f.end,f.energy,f.hops,f.goal);
   }else if(type==='depart'){
    const e=this.pending.splice(index,1)[0];this.launch(e.edge,e.from,e.time,e.energy,e.hops,e.goal??-1);
   }else{
    const slot=this.sourceCount++;
    // A weighted source launches a real ember upstream; all arrivals and gap
    // phases still pass through the existing event queue and graph router.
    const goal=slot%3===0?0:slot%12===5?2:slot%12===8?1:-1;
    if(goal>=0){const g=SYNAPSES[goal],edge=synapticRoutes[goal][g.from];this.launch(edge,g.from,eventTime,.98,12,goal);}
    else{const node=Math.floor(this.random()*12),edges=NEURAL_ADJACENCY[node];this.launch(edges[Math.floor(this.random()*edges.length)],node,eventTime,.72+this.random()*.24,4);}
    this.nextSource=eventTime+1.85+this.random()*.95;
   }
  }
  this.pulses.fill(0);
  for(let i=0;i<this.flights.length;i++){
   const f=this.flights[i],e=NEURAL_EDGES[f.edge],phase=Math.max(0,Math.min(1,(time-f.start)/(f.end-f.start))),t=e.a===f.from?phase:1-phase;
   this.pulses.set([f.edge,t,Math.min(.18,.12/e.length),f.energy],i*4);
  }
  for(let i=0;i<this.nodes.length;i++){
   const age=time-this.arrivals[i];this.nodeAges[i]=Number.isFinite(age)?Math.max(0,age):100;
   this.nodes[i]=age<0?0:this.strength[i]*Math.exp(-Math.max(0,age-.48)*1.8);
  }
  for(const g of this.gaps){
   if(!g||time>g.afterEnd)continue;
   const charge=Math.min(1,Math.max(0,(time-g.arrival)/(g.chargeEnd-g.arrival))),after=time>g.dischargeEnd?Math.exp(-(time-g.dischargeEnd)*4):1;
   this.nodes[g.from]=Math.max(this.nodes[g.from],(.25+charge*.75)*g.energy*after);this.nodeAges[g.from]=Math.max(.4,this.nodeAges[g.from]);
   if(time>g.dischargeStart){this.nodes[g.to]=Math.max(this.nodes[g.to],g.energy*after);this.nodeAges[g.to]=Math.max(.4,this.nodeAges[g.to]);}
  }
  this.last=time;
 }
}
