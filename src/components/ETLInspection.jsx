import {createPortal} from 'react-dom';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {EditorialText,EditorialCTA} from './EditorialElements.jsx';
import {ETL_SOURCES,ETL_TRANSFORMS,ETL_OUTPUTS,ETL_BY_ID,ETL_OVERVIEW,ETL_CONTENT_SCOPE} from '../content/etlArchitecture.js';
import './ETLInspection.css';

const sourceY=i=>88+i*60;
const centerY=i=>183+i*2.5;
const flows=Array.from({length:25},(_,i)=>{
 const source=Math.floor(i/5),destination=i%5,sy=sourceY(source)+(destination-2)*2.8,cy=centerY(i),dy=sourceY(destination)+(source-2)*2.8;
 const start=`M168 ${sy} H188 l5 -2 h9 l5 2 H222 C270 ${sy} 282 ${cy} 330 ${cy}`;
 let center='';for(let j=0;j<6;j++){const x=345+j*65;center+=` H${x} l5 ${i%3===0?-2:1} h11 l5 ${i%3===0?2:-1}`;}
 const end=` H768 C820 ${cy} 834 ${dy} 880 ${dy} h12 l5 -2 h10 l5 2 H928`;
 return {id:i,source:ETL_SOURCES[source].id,destination:ETL_OUTPUTS[destination].id,d:start+center+end};
});
const stepX=i=>355+i*70;

function TransformEmphasis({active,step}){
 const clipId=useId();
 const x=stepX(step);
 return <g key={active} className="etl-path-emphasis" data-etl-path={active} data-etl-path-kind="transform" aria-hidden="true">
  <defs><clipPath id={clipId}>
   <rect x={x-34} y="178" width="68" height="71"/>
  </clipPath></defs>
  <g clipPath={`url(#${clipId})`}>
   {flows.map(flow=><path key={flow.id} className="etl-wire-accent" d={flow.d}/>)}
   <path className="etl-local-signal" pathLength="100" d={`M${x-34} 213 H${x+34}`}/>
  </g>
 </g>;
}

function Schematic({active,detail,onHover,onFocusNode,onInspect}){
 const step=ETL_TRANSFORMS.findIndex(node=>node.id===active);
 const local=step>=0;
 const endpoint=local?null:active;
 const control=(n,x,y,transform=false)=> <g key={n.id} id={`etl-node-${n.id}`} className={`etl-node${active===n.id?' is-active':''}`} role="button" tabIndex={0}
   aria-label={`${n.title}: inspect ${n.kind.toLowerCase()}`} aria-pressed={detail===n.id} data-etl-node={n.id}
   onPointerEnter={event=>{if(event.pointerType!=='touch')onHover(n.id);}}
   onPointerLeave={()=>onHover(null)}
   onFocus={event=>{if(event.currentTarget.matches(':focus-visible'))onFocusNode(n.id);}} onBlur={()=>onFocusNode(null)}
   onClick={()=>onInspect(n.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onInspect(n.id);}}}>
   <title>{n.summary}</title>
   {transform?<>
    <path className="etl-path-hit" d={`M${x-30} 213 H${x+30}`}/>
    <path className="etl-leader" d={`M${x} ${y<210?y+25:y-25} V${y<210?177:249}`}/>
    <circle className="etl-junction" cx={x} cy={y<210?177:249} r="3"/>
    <rect x={x-48} y={y-18} width="96" height="45" className="etl-hit"/>
    <text x={x} y={y-7} textAnchor="middle" className="etl-code">{n.code}</text>
    {(n.title.includes(' / ')?n.title.split(' / '):n.title.split(' ')).map((line,i)=><text key={line} x={x} y={y+10+i*14} textAnchor="middle" className="etl-node-title">{line}</text>)}
   </>:<>
    <rect x={x-8} y={y-26} width={x<200?137:190} height="51" className="etl-hit"/>
    <text x={x} y={y-12} className="etl-code">{n.code} / {n.kind}</text>
    <text x={x} y={y+5} className="etl-node-title">{n.title}</text>
    <path className="etl-port" d={x<200?`M154 ${y-8} v16 M154 ${y} h12`:`M930 ${y-8} v16 M928 ${y} h8`}/>
   </>}
 </g>;
 return <svg className={`etl-schematic${local?' has-local-emphasis':''}`} viewBox="0 0 1160 420" aria-label="Extract, transform and load: an illustrative overview of Unity’s processing architecture">
  <text x="32" y="28" className="etl-section-label">01 / EXTRACT</text><text x="350" y="28" className="etl-section-label">02 / TRANSFORM</text><text x="946" y="28" className="etl-section-label">03 / LOAD</text>
  <path className="etl-guide" d="M320 45 V68 M320 352 V380 M782 45 V68 M782 352 V380"/>
  {flows.map(f=>{
   // Extract and Load select the original uninterrupted strands, including
   // their existing staggered signals. Transform owns only its local overlay.
   const state=!endpoint?'':endpoint===f.source||endpoint===f.destination?' is-connected':' is-unrelated';
   return <g key={f.id} data-etl-flow={`${f.source}:${f.destination}`} className={`etl-flow${state}`}>
    <path d={f.d} className="etl-wire"/><path d={f.d} pathLength="1000" className="etl-signal" style={{animationDelay:`-${f.id*.31}s`}}/>
   </g>;
  })}
  {local&&<TransformEmphasis active={active} step={step}/>}
  {ETL_SOURCES.map((n,i)=>control(n,32,sourceY(i)))}
  {ETL_TRANSFORMS.map((n,i)=>control(n,stepX(i),i%2?291:128,true))}
  {ETL_OUTPUTS.map((n,i)=>control(n,946,sourceY(i)))}
  <text x="32" y="396" className="etl-note">DISTINCT ACQUISITION STREAMS</text><text x="353" y="396" className="etl-note">SHARED PROCESSING FAMILIES / INSPECT A PATHWAY</text>
 </svg>;
}

// Shared Motion UI scheduler; no new native renderer/RAF. Outgoing copy clears
// quickly, then the latest hover resolves heading-first without layout movement.
function ContextCallout({info}){
 const reduced=useReducedMotion();
 const copy=<>
  <p className="etl-context-kicker">{info.code}{info.kind?` / ${info.kind}`:''}</p>
  <h3 className="etl-context-heading">{info.title}</h3>
  <p className="etl-context-copy">{info.summary}</p>
 </>;
 return <div className="etl-context" aria-live="polite" aria-atomic="true">
  {reduced?<div className="etl-context-state">{copy}</div>:<AnimatePresence mode="wait" initial={false}>
   <motion.div key={info.code} className="etl-context-state" initial={false} animate={{opacity:1,x:0}} exit={{opacity:0,x:-3}} transition={{duration:.14,ease:[.22,.8,.3,1]}}>
    {copy}
   </motion.div>
  </AnimatePresence>}
 </div>;
}
function StageIndicators({active}){
 const groups=[ETL_SOURCES,ETL_TRANSFORMS,ETL_OUTPUTS],current=ETL_BY_ID[active];
 return <div className="etl-mini-indicators" role="img" aria-label={current?`${current.code}: ${current.title} active`:'Extract, Transform and Load inspection markers; no stage selected'}>
  {groups.map((group,g)=><span key={g} className="etl-indicator-group" data-etl-indicator-group={g}>
   {group.map((stage,i)=><span key={stage.id} className={`etl-mini-marker${active===stage.id?' is-current':''}`} data-etl-marker={stage.id} style={{'--marker-phase':`${(i+g*2)*.018}s`}}><i/></span>)}
  </span>)}
 </div>;
}

function InspectionWindow({onClose,closing,onExited}){
 const [hover,setHover]=useState(null),[focusNode,setFocusNode]=useState(null),[detail,setDetail]=useState(null),[detailClosing,setDetailClosing]=useState(false);
 const close=useRef(null),windowRef=useRef(null),detailHeading=useRef(null),detailPanel=useRef(null),previousDetail=useRef(null),returningFocus=useRef(false);
 const active=hover||focusNode||detail,info=ETL_BY_ID[detail||active]||ETL_OVERVIEW,node=ETL_BY_ID[detail];
 useLayoutEffect(()=>{close.current?.focus({preventScroll:true});},[]);
 useLayoutEffect(()=>{
  if(detail){
   if(detailPanel.current)detailPanel.current.scrollTop=0;
   detailHeading.current?.focus({preventScroll:true});
  }else if(previousDetail.current){
   returningFocus.current=true;
   document.getElementById(`etl-node-${previousDetail.current}`)?.focus({preventScroll:true});
   returningFocus.current=false;
  }
  previousDetail.current=detail;
 },[detail]);
 useEffect(()=>{
  const escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}};
  window.addEventListener('keydown',escape,true);
  return()=>window.removeEventListener('keydown',escape,true);
 },[onClose]);
 useEffect(()=>{
  if(!closing&&!detailClosing)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const settle=()=>{if(media.matches){if(closing)onExited();else {setDetailClosing(false);setHover(null);setDetail(null);}}};
  media.addEventListener('change',settle);settle();
  return()=>media.removeEventListener('change',settle);
 },[closing,detailClosing,onExited]);
 const inspect=id=>{setDetailClosing(false);setHover(null);setFocusNode(null);setDetail(id);};
 const finishBack=()=>{setDetailClosing(false);setHover(null);setDetail(null);};
 const back=()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)finishBack();else setDetailClosing(true);};
 const keyDown=e=>{
  e.stopPropagation();
  if(e.defaultPrevented)return;
  if(e.key==='Escape'){e.preventDefault();onClose();return;}
  if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(e.key)){
   if(e.key===' '&&e.target.closest('button,select'))return;
   const pane=e.target.closest('.etl-detail');
   const target=pane&&pane.scrollHeight>pane.clientHeight?pane:windowRef.current;
   if(e.target.tagName==='SELECT')return;
   e.preventDefault();const h=target.clientHeight;
   target.scrollBy({top:e.key==='Home'?-target.scrollHeight:e.key==='End'?target.scrollHeight:e.key==='PageDown'||e.key===' '&&!e.shiftKey?h*.85:e.key===' '&&e.shiftKey?-h*.85:e.key==='PageUp'?-h*.85:e.key==='ArrowDown'?40:-40,behavior:'instant'});
  }
 };
 return createPortal(<div className={`etl-inspection-layer${closing?' is-closing':''}`} data-etl-overlay onKeyDown={keyDown} onWheel={e=>e.stopPropagation()}>
  <div className="etl-atmosphere" aria-hidden="true"/>
  <section ref={windowRef} id="etl-inspection-window" className="etl-inspection-window" role="dialog" aria-modal="false" aria-labelledby="etl-window-title" aria-describedby="etl-window-description" tabIndex={-1} data-etl-scroll data-no-particle-burst onAnimationEnd={e=>{if(e.target===windowRef.current&&e.animationName==='etl-window-out')onExited();}}>
   <header className="etl-window-header"><div><p className="etl-console-kicker">UNITY ENGINEERING / 04</p><h2 id="etl-window-title">ETL <span>/ Inspection</span></h2></div><div className="etl-window-tools"><span>ARCHITECTURE VIEW</span><button ref={close} type="button" className="etl-console-button" aria-label="Close ETL inspection" onClick={onClose}>Close <i aria-hidden="true">×</i></button></div></header>
   <p id="etl-window-description" className="etl-window-description">Acquire distinct streams. Inspect the transformations. Follow connected information into use.</p>
   <p className="etl-pan-hint">Pan the schematic sideways, or choose a stage below.</p>
   <div className={`etl-workspace${detail?' has-detail':''}`}>
    <div className="etl-schematic-scroll"><Schematic active={active} detail={detail} onHover={setHover} onFocusNode={id=>{if(!returningFocus.current)setFocusNode(id);}} onInspect={inspect}/></div>
    {node&&<section ref={detailPanel} className={`etl-detail${detailClosing?' is-leaving':''}`} onAnimationEnd={e=>{if(detailClosing&&e.target===e.currentTarget&&e.animationName==='etl-detail-out')finishBack();}} data-etl-scroll aria-labelledby="etl-detail-title">
     <button type="button" className="etl-console-button etl-back" onClick={back}>← Back to overview</button>
     <p className="etl-detail-code">{node.code} / {node.kind}</p><h3 ref={detailHeading} id="etl-detail-title" tabIndex={-1}>{node.title}</h3>
     <dl><dt>Inputs</dt><dd>{node.inputs}</dd><dt>Processing purpose</dt><dd>{node.purpose}</dd><dt>Outputs / use</dt><dd>{node.outputs}</dd></dl>
    </section>}
   </div>
   <footer className="etl-console-footer"><ContextCallout info={info}/><div className="etl-console-scope"><StageIndicators active={active}/><label htmlFor="etl-inspect-select">Inspect a stage <select id="etl-inspect-select" value={detail||''} onChange={e=>e.target.value&&inspect(e.target.value)}><option value="">Choose a pathway</option>{[['Extract',ETL_SOURCES],['Transform',ETL_TRANSFORMS],['Load',ETL_OUTPUTS]].map(([label,list])=><optgroup label={label} key={label}>{list.map(n=><option key={n.id} value={n.id}>{n.code} / {n.title}</option>)}</optgroup>)}</select></label><small>{ETL_CONTENT_SCOPE}</small></div></footer>
  </section>
 </div>,document.body);
}

export default function ETLChapter({intro}){
 const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),trigger=useRef(null),wasOpen=useRef(false);
 useLayoutEffect(()=>{if(!open&&wasOpen.current)trigger.current?.querySelector('button')?.focus({preventScroll:true});wasOpen.current=open;},[open]);
 const finishClose=()=>{setOpen(false);setClosing(false);};
 const requestClose=()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)finishClose();else setClosing(true);};
 return <>
  <section ref={trigger} className={`chapter-presentation chapter-editorial editorial-${intro.placement}`} data-chapter-intro="etl" aria-label="ETL introduction" inert={open} style={open?{visibility:'hidden'}:undefined} data-no-particle-burst>
   <EditorialText {...intro}><EditorialCTA onClick={()=>setOpen(true)} controls={open?'etl-inspection-window':undefined} expanded={open} hasPopup="dialog">{intro.cta}</EditorialCTA></EditorialText>
  </section>
  {open&&<InspectionWindow onClose={requestClose} closing={closing} onExited={finishClose}/>}
 </>;
}
