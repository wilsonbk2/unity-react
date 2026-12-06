import {useEffect,useRef} from 'react';
import './ButtonParticles.css';
// One scheduler for every mounted icon; idle icons consume no frames.
const live=new Set();let frame=0,last=0;
function tick(now){const dt=Math.min(40,now-last||16);last=now;for(const update of [...live])if(!update(dt))live.delete(update);frame=live.size?requestAnimationFrame(tick):0;}
function wake(update){live.add(update);if(!frame){last=0;frame=requestAnimationFrame(tick);}}
const count=11,edges=[];for(let i=0;i<count;i++)for(let j=i+1;j<count;j++)edges.push([i,j]);
export default function ButtonParticles(){
 const ref=useRef(null);
 useEffect(()=>{const root=ref.current,button=root.closest('button');if(!button)return;const dots=[...root.querySelectorAll('circle')],lines=[...root.querySelectorAll('line')],q=matchMedia('(prefers-reduced-motion: reduce)');let hover=false,focus=false,amount=0,phase=0;
 const draw=()=>{const points=[];for(let i=0;i<count;i++){const z=1-2*(i+.5)/count,r=Math.sqrt(1-z*z),a=i*2.399963+phase*.19;let x=r*Math.cos(a),y=r*Math.sin(a),depth=z;const tilt=.44+Math.sin(phase*.11)*.13;const yy=y*Math.cos(tilt)-depth*Math.sin(tilt);depth=y*Math.sin(tilt)+depth*Math.cos(tilt);y=yy;depth+=Math.sin(phase*.47+i)*.12;x+=Math.sin(phase*.61+i*1.7)*.08;y+=Math.cos(phase*.49+i*2.1)*.08;const perspective=1/(1-depth*.23);const base=[[7.5,3.5],[3.5,10.5],[12.5,11.5]][i%3];points.push({x:base[0]+(7.5+x*5.1*perspective-base[0])*amount,y:base[1]+(7.5+y*5.1*perspective-base[1])*amount,z:depth});const p=points[i];dots[i].setAttribute('cx',p.x);dots[i].setAttribute('cy',p.y);dots[i].setAttribute('r',.48+(depth+1)*.23);dots[i].style.opacity=amount*(.36+(depth+1)*.3);}
 edges.forEach(([a,b],i)=>{const p=points[a],p2=points[b],d=Math.hypot(p.x-p2.x,p.y-p2.y,(p.z-p2.z)*3);const opacity=amount*Math.max(0,1-d/7)*.65;const l=lines[i];l.setAttribute('x1',p.x);l.setAttribute('y1',p.y);l.setAttribute('x2',p2.x);l.setAttribute('y2',p2.y);l.style.opacity=opacity;});root.style.setProperty('--network-amount',amount);};
 const update=dt=>{const target=hover||focus?1:0;amount+=(target-amount)*(1-Math.exp(-dt/145));if(Math.abs(target-amount)<.002)amount=target;if(target)phase+=dt*1.35/1000;draw();return target||amount>0;};
 const sync=()=>{if(q.matches){amount=hover||focus?1:0;draw();live.delete(update);}else wake(update);};const enter=()=>{hover=true;sync();},leave=()=>{hover=false;sync();},onFocus=()=>{focus=button.matches(':focus-visible');sync();},blur=()=>{focus=false;sync();};button.addEventListener('pointerenter',enter);button.addEventListener('pointerleave',leave);button.addEventListener('focus',onFocus);button.addEventListener('blur',blur);q.addEventListener('change',sync);return()=>{live.delete(update);button.removeEventListener('pointerenter',enter);button.removeEventListener('pointerleave',leave);button.removeEventListener('focus',onFocus);button.removeEventListener('blur',blur);q.removeEventListener('change',sync);};
 },[]);
 return <span ref={ref} className="editorial-cta-light button-particles" aria-hidden="true"><i/><i/><i/><svg viewBox="0 0 15 15" fill="none">{edges.map(([a,b])=><line key={`${a}-${b}`}/>)}{Array.from({length:count},(_,i)=><circle key={i}/>)}</svg></span>;
}
