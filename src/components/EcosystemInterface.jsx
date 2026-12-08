import {createPortal} from 'react-dom';
import {useCallback,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {AnimatePresence,MotionConfig,motion,useIsPresent} from 'motion/react';
import {EditorialText,EditorialCTA} from './EditorialElements.jsx';
import PowerAppsWorkflowDiagram from './PowerAppsWorkflowDiagram.jsx';
import PythonAutomationDiagram from './PythonAutomationDiagram.jsx';
import {ECOSYSTEM_PLATFORMS} from '../content/ecosystemPlatforms.js';
import sharepoint from '../assets/ecosystem/sharepoint-legacy.svg';
import './ChapterEntry.css';
import './EcosystemInterface.css';

const subscribe=fn=>{const q=matchMedia('(prefers-reduced-motion: reduce)');q.addEventListener('change',fn);return()=>q.removeEventListener('change',fn);};
const getReduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease=[.2,.78,.24,1];
const videoDemos={
 bi:{title:'Operational Intelligence',file:'power-bi-demo.mp4',ratio:1540/860},
 automate:{title:'Workflow Automation',file:'power-automate-demo.mp4',ratio:1710/864},
};
const videoStyles=`
.eco-video-dialog{box-sizing:border-box;width:min(70rem,calc(100% - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:clamp(10px,2vw,22px);overflow:auto;overscroll-behavior:contain;border:1px solid color-mix(in srgb,var(--eco-video-tone) 62%,#fff1);border-radius:12px;background:radial-gradient(ellipse at top left,color-mix(in srgb,var(--eco-video-tone) 10%,#10141a),#080b10 60%);color:#eef1f5;box-shadow:0 22px 90px #000b,0 0 28px color-mix(in srgb,var(--eco-video-tone) 13%,transparent)}
.eco-video-dialog::backdrop{background:#030509dd;transition:opacity .24s ease}
.eco-video-dialog[open]:not([data-leaving])::backdrop{animation:eco-video-shade-in .24s ease both}
.eco-video-dialog[data-leaving]::backdrop{opacity:0}
@keyframes eco-video-shade-in{from{opacity:0}to{opacity:1}}
.eco-video-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.eco-video-heading p{margin:0 0 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--eco-video-tone)}
.eco-video-heading h2{margin:0;font-size:clamp(16px,3vw,26px);line-height:1.12;font-weight:600}
.eco-video-heading .eco-close{min-inline-size:0;gap:7px;padding-inline:10px;border-color:color-mix(in srgb,var(--eco-video-tone) 40%,transparent)}
.eco-video-heading .eco-close:focus-visible{outline-color:var(--eco-video-tone)}
.eco-video-frame{position:relative;background:#000;border-radius:6px}
.eco-video-frame video{display:block;width:100%;aspect-ratio:var(--eco-video-ratio);max-height:max(64px,calc(100dvh - 144px));object-fit:contain;background:#000;border-radius:inherit}
.eco-video-frame video:fullscreen{max-height:none;width:100%;height:100%;border-radius:0}
.eco-video-error{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:12px;text-align:center;background:#080b10e8}
@media(prefers-reduced-motion:reduce){.eco-video-dialog::backdrop{animation:none!important;transition:none}}
`;

function EcosystemVideo({platform,onDismiss,reduced}){
 const dialog=useRef(null),player=useRef(null),close=useRef(null);
 const [failed,setFailed]=useState(false),present=useIsPresent();
 const demo=videoDemos[platform.id];
 useLayoutEffect(()=>{
  const modal=dialog.current,video=player.current;
  modal.showModal();
  close.current?.focus({preventScroll:true});
  video.src=`${import.meta.env.BASE_URL}media/${demo.file}`;
  return()=>{
   video.pause();video.removeAttribute('src');video.load();
   if(modal.open)modal.close();
  };
 },[demo.file]);
 useLayoutEffect(()=>{if(!present)player.current?.pause();},[present]);
 const dismiss=()=>{player.current?.pause();onDismiss();};
 return <motion.dialog ref={dialog} id="eco-video-viewer" className="eco-video-dialog" aria-labelledby="eco-video-title" aria-modal="true" data-no-particle-burst data-leaving={!present?true:undefined}
  style={{'--eco-video-tone':platform.tone,'--eco-video-ratio':demo.ratio}} initial={{opacity:0,y:reduced?0:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:reduced?0:5}} transition={{duration:reduced?0:.24,ease}}
  onCancel={e=>{e.preventDefault();dismiss();}} onKeyDown={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
  <style>{videoStyles}</style>
  <header className="eco-video-heading">
   <div><p>{platform.name}</p><h2 id="eco-video-title">{demo.title}</h2></div>
   <button ref={close} type="button" className="eco-control eco-close" aria-label="Close video" onClick={dismiss}>Close <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round"/></svg></button>
  </header>
  <div className="eco-video-frame">
   <video ref={player} controls playsInline preload="metadata" poster={platform.art} aria-label={`${platform.name}: ${demo.title}`} onError={()=>setFailed(true)}/>
   {failed&&<p className="eco-video-error" role="status">This recording could not be loaded. Close the viewer and try again.</p>}
  </div>
 </motion.dialog>;
}

// One pointer sample per paint, only while the pointer is moving. Bounds are
// sampled on entry (or the first move after a resize/scroll), not on each move.
function useArtworkPointer(reduced){
 const target=useRef(null),bounds=useRef(null),point=useRef(null),frame=useRef(0);
 const reset=useCallback(()=>{
  cancelAnimationFrame(frame.current);frame.current=0;
  target.current?.style.removeProperty('--eco-x');
  target.current?.style.removeProperty('--eco-y');
  target.current=null;bounds.current=null;point.current=null;
 },[]);
 useLayoutEffect(()=>{
  const invalidate=()=>{bounds.current=null;};
  const visibility=()=>{if(document.hidden)reset();};
  window.addEventListener('resize',invalidate);
  window.addEventListener('scroll',invalidate,true);
  document.addEventListener('visibilitychange',visibility);
  return()=>{window.removeEventListener('resize',invalidate);window.removeEventListener('scroll',invalidate,true);document.removeEventListener('visibilitychange',visibility);reset();};
 },[reduced,reset]);
 const track=e=>{
  if(reduced||e.pointerType==='touch')return;
  if(target.current!==e.currentTarget){reset();target.current=e.currentTarget;}
  point.current=[e.clientX,e.clientY];
  if(frame.current)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=0;
   const panel=target.current;
   if(!panel||document.hidden)return;
   const rect=bounds.current??(bounds.current=panel.getBoundingClientRect());
   const axis=(value,start,size)=>Math.max(-1,Math.min(1,2*(value-start)/Math.max(1,size)-1)).toFixed(3);
   panel.style.setProperty('--eco-x',axis(point.current[0],rect.left,rect.width));
   panel.style.setProperty('--eco-y',axis(point.current[1],rect.top,rect.height));
  });
 };
 return {track,reset};
}
function MigrationDiagram({platform}){
 const isDataverse=platform.id==='dataverse';
 if(!isDataverse&&platform.id!=='sql')return null;
 const steps=isDataverse?[
  {name:'SharePoint',note:'Earlier list storage',icon:sharepoint},
  {name:'Dataverse',note:'Current application data',icon:platform.image},
 ]:[
  {name:'Access',note:'Legacy queries'},
  {name:'SQL Server',note:'Querying and staging',icon:platform.image},
  {name:'Stored procedures',note:'Scheduled on the server'},
  {name:'Unity backend',note:'Prepared data foundation'},
 ];
 return <figure className="eco-migration" data-pipeline={isDataverse?'dataverse':'sql'}>
  <figcaption>{isDataverse?'Data migration':'Backend evolution'}</figcaption>
  <ol>
   {steps.map(({name,note,icon})=><li key={name} tabIndex={0}>
    {icon&&<img src={icon} alt="" width="26" height="26"/>}
    <div><strong>{name}</strong><span>{note}</span></div>
   </li>)}
  </ol>
 </figure>;
}
function PlatformWindow({onClose,reduced}){
 const [selected,setSelected]=useState(null),close=useRef(null),controls=useRef([]);
 const [video,setVideo]=useState(null),videoTrigger=useRef(null);
 const present=useIsPresent();
 const {track,reset}=useArtworkPointer(reduced||!present);
 const select=id=>{reset();if(id&&id!==selected){const detail=document.getElementById('eco-detail-'+id);if(detail)detail.scrollTop=0;}setSelected(id);};
 const overview=()=>{
  // Keep keyboard focus on a live control when the toolbar button disables.
  const index=ECOSYSTEM_PLATFORMS.findIndex(p=>p.id===selected);
  controls.current[index]?.focus({preventScroll:true});
  select(null);
 };
 const openVideo=(platform,event)=>{
  videoTrigger.current=event.currentTarget;
  reset();setVideo(platform);
 };
 const dismissVideo=()=>setVideo(null);
 const restoreVideoFocus=()=>{
  videoTrigger.current?.focus({preventScroll:true});videoTrigger.current=null;
 };
 useLayoutEffect(()=>{close.current?.focus({preventScroll:true});},[]);
 useLayoutEffect(()=>{if(!present)return;const key=e=>{if(e.key==='Escape'&&!videoTrigger.current){e.preventDefault();e.stopPropagation();if(selected)overview();else onClose();}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[selected,onClose,reset,present]);
 const move=(e,i)=>{let next;if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%6;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+5)%6;else if(e.key==='Home')next=0;else if(e.key==='End')next=5;else return;e.preventDefault();controls.current[next]?.focus({preventScroll:true});};
 return <><motion.div className="eco-backdrop" data-leaving={!present?true:undefined} inert={!present} data-no-particle-burst initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.35}}>
  <motion.section className="eco-window" role="dialog" aria-modal="false" aria-labelledby="eco-title" initial={reduced?false:{y:18,opacity:0}} animate={{y:0,opacity:1}} exit={{y:reduced?0:10,opacity:0}} transition={{duration:reduced?0:.5,ease}}>
   <header className="eco-header"><div><p>UNITY ENGINEERING / 07</p><h2 id="eco-title">Connected capabilities</h2><span>Six technologies. A shared direction.</span></div><button ref={close} className="eco-control eco-close" onClick={onClose} aria-label="Close Ecosystem interface">Close <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round"/></svg></button></header>
   <div className="eco-toolbar"><p>{selected?'Select another technology, or return to the complete landscape.':'Explore the platforms supporting Unity’s connected experience.'}</p><button className="eco-control" disabled={!selected} onClick={overview}>All platforms</button></div>
   <div className={`eco-panels${selected?' has-selection':''}`}>
    {ECOSYSTEM_PLATFORMS.map((platform,i)=>{
     const active=selected===platform.id, detailId=`eco-detail-${platform.id}`;
     return <article key={platform.id} className={`eco-panel${active?' is-expanded':''}`} style={{'--platform-tone':platform.tone}} data-platform={platform.id} onPointerMove={track} onPointerLeave={reset} onPointerCancel={reset}>
      <div className="eco-surface">
       <div className="eco-artwork" aria-hidden="true">
        <img className="eco-art" src={platform.art} alt="" decoding="async"/>
        <span className="eco-art-light"/>
       </div>
       <button ref={el=>{controls.current[i]=el;}} className="eco-panel-toggle" aria-expanded={active} aria-controls={detailId} onClick={()=>select(active?null:platform.id)} onKeyDown={e=>move(e,i)} aria-label={platform.id!=='apps'?`${String(i+1).padStart(2,'0')} ${platform.name}`:undefined}>
        <span className="eco-number">{String(i+1).padStart(2,'0')}</span>
        <img src={platform.cardLogo??platform.image} alt={platform.id==='apps'?'':`${platform.name} logo`} className={`eco-platform-image${platform.id==='python'?' is-wordmark':''}`}/>
        <span className="eco-platform-name">{platform.name}</span><span className="eco-platform-role">{platform.role}</span><span className="eco-expand-cue" aria-hidden="true">{active?'−':'+'}</span>
       </button>
       {platform.media&&videoDemos[platform.id]&&<button type="button" className="eco-video" onClick={e=>openVideo(platform,e)} aria-haspopup="dialog" aria-controls={video?.id===platform.id?'eco-video-viewer':undefined} aria-label={`${platform.name} video`}><span aria-hidden="true">▷</span> Video</button>}
       <div id={detailId} className="eco-detail" inert={!active} aria-hidden={!active} tabIndex={active?0:-1} role="region" aria-label={`${platform.name} information`}>
        <h3>{platform.headline}</h3>
        <p>{platform.description}</p>
        <ul>{platform.capabilities.map(point=><li key={point}>{point}</li>)}</ul>
        {platform.evolution&&<p className="eco-evolution">{platform.evolution}</p>}
        <MigrationDiagram platform={platform}/>
        {platform.id==='apps'&&<PowerAppsWorkflowDiagram logo={platform.image} active={active&&present}/>}
        {platform.id==='python'&&<PythonAutomationDiagram logo={platform.image} active={active&&present}/>}
        {platform.media&&videoDemos[platform.id]&&<div className="eco-media-reservation"><span>{platform.media.label}</span><p>{videoDemos[platform.id].title}</p><small>Open the recording with the Video button.</small></div>}
       </div>
      </div>
     </article>;
    })}
   </div>
   <footer className="eco-footer"><span>APPLICATION · DATA · AUTOMATION · INSIGHT</span><span>Use arrow keys to explore · Escape to return</span></footer>
  </motion.section>
 </motion.div>
 <AnimatePresence onExitComplete={restoreVideoFocus}>
  {present&&video&&<EcosystemVideo key={video.id} platform={video} onDismiss={dismissVideo} reduced={reduced}/>}
 </AnimatePresence></>;
}
export default function EcosystemChapter({intro}){
 const [open,setOpen]=useState(false),trigger=useRef(null),restore=useRef(false);
 const reduced=useSyncExternalStore(subscribe,getReduced,()=>true);
 const dismiss=useCallback(()=>{restore.current=true;setOpen(false);},[]);
 useLayoutEffect(()=>{if(!open&&restore.current){restore.current=false;trigger.current?.querySelector('button')?.focus({preventScroll:true});}},[open]);
 return <MotionConfig reducedMotion={reduced?'always':'never'}>
  <section className="chapter-presentation chapter-editorial editorial-center ecosystem-entry current-entry-controls" data-chapter-intro="ecosystem" data-no-particle-burst inert={open} style={{visibility:open?'hidden':undefined}} aria-label="Ecosystem introduction"><EditorialText {...intro}><div ref={trigger}><EditorialCTA onClick={()=>setOpen(true)}>{intro.cta}</EditorialCTA></div></EditorialText></section>
  {createPortal(<AnimatePresence>{open&&<PlatformWindow onClose={dismiss} reduced={reduced}/>}</AnimatePresence>,document.body)}
 </MotionConfig>;
}