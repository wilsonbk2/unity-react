import {createPortal} from 'react-dom';
import {useCallback,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {AnimatePresence,MotionConfig,motion} from 'motion/react';
import {EditorialText,EditorialCTA} from './EditorialElements.jsx';
import {APPLICATION_FEATURES,APPLICATION_FILM} from '../content/applicationFeatures.js';
import UnityGuidedTour from './UnityGuidedTour.jsx';
import './ApplicationShowcase.css';
import './ChapterEntry.css';

const ease=[.2,.78,.24,1];
const reducedQuery=()=>window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribeMotion=fn=>{const m=reducedQuery();m.addEventListener('change',fn);return()=>m.removeEventListener('change',fn);};
const getMotion=()=>reducedQuery().matches;
const serverMotion=()=>true;
function useCalmMotion(){return useSyncExternalStore(subscribeMotion,getMotion,serverMotion);}
function useEscape(callback){useLayoutEffect(()=>{const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();callback();}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[callback]);}

function ActionSymbol({kind}){
 return <svg className="app-action-symbol" viewBox="0 0 64 64" fill="none" aria-hidden="true">{kind==='library'?<><rect x="10" y="10" width="44" height="44" rx="2"/><path d="M10 23h44M24 23v31M31 32h15M31 41h15"/></>:kind==='people'?<><circle cx="25" cy="20" r="8"/><path d="M10 52v-8c0-15 30-15 30 0v8M41 13c13-4 17 16 4 17m0 7c10 0 13 7 13 15"/></>:kind==='visibility'?<><path d="M10 53V34h10v19M27 53V22h10v31M44 53V10h10v43"/></>:kind==='automation'?<><circle cx="32" cy="32" r="12"/><path d="M28 5h8l3 10 9-4 6 6-4 9 10 3v8l-10 3 4 9-6 6-9-4-3 9h-8l-3-9-9 4-6-6 4-9-9-3v-8l9-3-4-9 6-6 9 4z"/></>:kind==='demo'?<><path d="M5 15h15v15H5zM44 34h15v15H44zM20 23h13v19h11"/><circle cx="38" cy="15" r="8"/></>:<><path d="m32 7 25 14-25 14L7 21zM7 32l25 14 25-14M7 43l25 14 25-14"/></>}</svg>;
}
function FeatureVisual({feature,showScreenshot=false}){
 const [failed,setFailed]=useState(false);
 const icons={
  history:'M14 8h38v42H14zM23 19h20M23 28h20M23 37h12',
  intelligence:'M8 8h16v12H8zM48 8h16v12H48zM28 38h16v12H28zM24 14h12v24M48 14H36M17 20v24h11M56 20v24H44',
  workflow:'M12 7h18v12H12zM12 30h18v12H12zM42 18h18v12H42zM30 13h6v11h6M30 36h6V24',
  form:'M18 4h26l10 10v34H18zM44 4v11h10M25 23h22M25 31h22M25 39h14',
  accelerate:'m12 13 16 13-16 13m22-26 16 13-16 13M60 10v32',
  identifier:'M8 12h56v30H8zM17 21h17M17 32h10M46 19v16M38 27h16',
  message:'M8 8h56v32H30L16 50V40H8zM18 19h36M18 29h26',
  access:'M36 4 60 13v17c0 12-24 23-24 23S12 42 12 30V13zM24 27l9 9 16-19',
  display:'M7 7h58v36H7zM26 51h20M36 43v8M36 7v36',
  ticket:'M16 5h34l8 9v37H16zM24 16h17M24 25h25M24 34h14M44 39v7m0 3v1',
  routing:'M7 5h16v12H7zM7 36h16v12H7zM48 21h16v12H48zM23 11h13v16h12M23 42h13V27',
 };
 return <div className="app-feature-art" data-feature-art={feature.visual} aria-hidden="true">
  {showScreenshot&&feature.thumbnail&&!failed
   ?<img src={feature.thumbnail} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>
   :<><svg viewBox="0 0 400 180" fill="none"><rect x="29" y="22" width="342" height="136" rx="2" className="app-preview-frame"/><path d="M29 44h342M115 44v114" className="app-preview-frame"/><path d="M44 61h48M44 77h32M44 93h40M44 109h24M44 125h37M146 129h63m12 0h57m14 0h48M146 141h43m12 0h72" className="app-preview-lines"/><g transform="translate(212 56)" className="app-preview-icon"><path d={icons[feature.visual]||icons.form}/></g><circle cx="41" cy="33" r="2"/><circle cx="50" cy="33" r="2"/><circle cx="59" cy="33" r="2"/></svg>
  <span>SCREEN VIEW RESERVED</span></>}
 </div>;
}
function FeatureMedia({feature,media}){
 const [failed,setFailed]=useState(false);
 if(media.src&&!failed)return media.type==='video'
  ?<video controls playsInline preload="metadata" poster={media.poster||undefined} onError={()=>setFailed(true)} aria-label={`${feature.name}: ${media.label}`}><source src={media.src}/></video>
  :<img src={media.src} alt={media.alt||`${feature.name}: ${media.label}`} decoding="async" onLoad={event=>event.currentTarget.classList.add('is-ready')} onError={()=>setFailed(true)}/>;
 return <div className="app-media-pending"><FeatureVisual feature={feature}/><div><span>{failed?'MEDIA UNAVAILABLE':'CURATED MEDIA / NOT YET CONNECTED'}</span><p>{media.label}</p><small>{failed?'This asset could not be loaded. Choose another view or return to the library.':'An approved screenshot or video will occupy this space.'}</small></div></div>;
}
function FeatureDetail({feature,reduced,onBack,origin,returnBox,onReturned}){
 const heading=useRef(null),[mediaIndex,setMediaIndex]=useState(0);
 useLayoutEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 const available=feature.media.filter(item=>item.src);
 const media=available[mediaIndex]||{id:'pending',label:'Interface view'};
 const categories=[...new Set(available.map(item=>item.category).filter(Boolean))];
 const option=item=><option key={item.id} value={item.id}>{item.label}</option>;
 const step=delta=>setMediaIndex(index=>(index+delta+available.length)%available.length);
 return <motion.article className="app-feature-detail" id="app-feature-detail" role="region" aria-labelledby="app-feature-heading" data-feature-detail={feature.id}
  style={{transformOrigin:'0 0'}}
  initial={reduced?{opacity:0}:{...origin,opacity:1}}
  animate={reduced?{opacity:returnBox?0:1}:returnBox?{...returnBox,opacity:1}:{x:0,y:0,scaleX:1,scaleY:1,opacity:1}}
  exit={{opacity:0,transition:{duration:0}}} onAnimationComplete={()=>{if(returnBox)onReturned();}}
  transition={{duration:reduced ? 0.1 : 0.55,ease}}>
  {!reduced&&<motion.div className="app-detail-echo" aria-hidden="true" initial={{opacity:1}} animate={{opacity:returnBox?1:0}} transition={{duration:.22,delay:returnBox?0:.12}}><FeatureVisual feature={feature} showScreenshot/></motion.div>}
  <motion.div className="app-detail-content" initial={{opacity:0}} animate={{opacity:returnBox?0:1}} exit={{opacity:0}} transition={{duration:reduced ? 0.1 : .3,delay:reduced||returnBox?0:.12}}>
   <div className="app-detail-top"><button className="app-showcase-button" onClick={onBack}>← Back to library</button><span>FEATURE {String(APPLICATION_FEATURES.indexOf(feature)+1).padStart(2,'0')} / {String(APPLICATION_FEATURES.length).padStart(2,'0')}</span></div>
   <div className="app-detail-layout">
    <div className="app-detail-media">
     <div className="app-media-frame"><FeatureMedia key={media.id} feature={feature} media={media}/></div>
     {available.length>1?<div className="app-media-browser" role="group" aria-label="Feature media views">
      <button type="button" className="app-showcase-button" onClick={()=>step(-1)} aria-label="Previous screenshot">←</button>
      <label className="app-media-picker"><span aria-live="polite">View {mediaIndex+1} of {available.length}</span>
       <select aria-label="Choose screenshot" value={media.id} onChange={event=>setMediaIndex(available.findIndex(item=>item.id===event.target.value))}>
        {categories.length?categories.map(category=><optgroup key={category} label={category}>{available.filter(item=>item.category===category).map(option)}</optgroup>):available.map(option)}
       </select>
      </label>
      <button type="button" className="app-showcase-button" onClick={()=>step(1)} aria-label="Next screenshot">→</button>
     </div>:available.length===1&&<p className="app-media-caption">{media.label}</p>}
    </div>
    <div className="app-detail-copy"><p className="app-technical-label">{feature.category}</p><h3 id="app-feature-heading" ref={heading} tabIndex={-1}>{feature.name}</h3><p>{feature.description}</p><ul>{feature.points.map(point=><li key={point}>{point}</li>)}</ul><small className="app-media-disclosure">Public-neutral Unity screenshots. Images are static and do not connect to production controls.</small></div>
   </div>
  </motion.div>
 </motion.article>;
}
function FeatureLibrary({onClose,reduced}){
 const [selected,setSelected]=useState(null),[returning,setReturning]=useState(false),[origin,setOrigin]=useState(null),[returnBox,setReturnBox]=useState(null);
 const closeRef=useRef(null),gridRef=useRef(null),stageRef=useRef(null),tiles=useRef(new Map()),lastFeature=useRef(null),returnFocus=useRef(false);
 useLayoutEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 const bounds=featureId=>{const tile=tiles.current.get(featureId).getBoundingClientRect(),stage=stageRef.current.getBoundingClientRect();return {x:tile.left-stage.left,y:tile.top-stage.top,scaleX:tile.width/stage.width,scaleY:tile.height/stage.height};};
 const back=useCallback(()=>{if(selected&&!returning){returnFocus.current=true;tiles.current.get(selected.id)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});setReturnBox(bounds(selected.id));setReturning(true);}},[selected,returning]);
 useEscape(useCallback(()=>{if(selected&&!returning)back();else onClose();},[selected,returning,back,onClose]));
 const open=feature=>{if(selected||returning)return;lastFeature.current=feature.id;setOrigin(bounds(feature.id));setReturnBox(null);setSelected(feature);};
 const finishReturn=()=>setReturning(false);
 useLayoutEffect(()=>{if(!selected&&!returning&&returnFocus.current){returnFocus.current=false;tiles.current.get(lastFeature.current)?.focus({preventScroll:true});}},[selected,returning]);
 const moveFocus=(event,index)=>{
  const columns=getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length;
  const delta={ArrowRight:1,ArrowLeft:-1,ArrowDown:columns,ArrowUp:-columns};
  let next;if(event.key in delta)next=Math.max(0,Math.min(APPLICATION_FEATURES.length-1,index+delta[event.key]));else if(event.key==='Home')next=0;else if(event.key==='End')next=APPLICATION_FEATURES.length-1;else return;
  event.preventDefault();tiles.current.get(APPLICATION_FEATURES[next].id)?.focus();
 };
 return <ShowcaseWindow title="Unity Interface" subtitle="Feature Library" onClose={onClose} closeRef={closeRef} kind="library" reduced={reduced}>
  <div className="app-library-introduction"><p>{APPLICATION_FEATURES.length} capabilities. One connected application.</p><span>Select a feature to explore its purpose and curated media space.</span></div>
  <div ref={stageRef} className="app-gallery-stage">
   <motion.div className="app-gallery-scroll" animate={{opacity:(selected&&!returning) ? 0.08 : 1}} transition={{duration:reduced?0:.25}} inert={Boolean(selected||returning)}>
    <div ref={gridRef} className="app-feature-grid">{APPLICATION_FEATURES.map((feature,index)=><motion.button key={feature.id} type="button" className="app-feature-tile" data-feature-tile={feature.id}
     ref={el=>{if(el)tiles.current.set(feature.id,el);else tiles.current.delete(feature.id);}}
     transition={{duration:reduced?0:.55,ease}}
     onClick={()=>open(feature)} onKeyDown={e=>moveFocus(e,index)} aria-label={`Explore ${feature.name}`} aria-expanded={selected?.id===feature.id} aria-controls={selected?.id===feature.id?'app-feature-detail':undefined}>
     <FeatureVisual feature={feature} showScreenshot/><div className="app-feature-caption"><span>{String(index+1).padStart(2,'0')} / {feature.category}</span><h3>{feature.name}</h3><i aria-hidden="true">↗</i></div>
    </motion.button>)}</div>
   </motion.div>
   <AnimatePresence initial={false} onExitComplete={finishReturn}>{selected&&<FeatureDetail key={selected.id} feature={selected} reduced={reduced} onBack={back} origin={origin} returnBox={returnBox} onReturned={()=>setSelected(null)}/>}</AnimatePresence>
  </div>
  <footer className="app-library-footer"><span>UNITY / APPLICATION CAPABILITIES</span><small>{selected?'Back returns to the selected tile. Escape returns to the library.':'Use arrow keys to explore. Enter opens a feature. Escape closes the library.'}</small></footer>
 </ShowcaseWindow>;
}
function ShowcaseWindow({title,subtitle,onClose,closeRef,kind,reduced,children}){
 return <motion.div className="app-inspection-layer" data-application-mode={kind} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced ? 0.1 : .28,ease}}
  onWheel={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
  <div className="app-inspection-atmosphere" aria-hidden="true"/>
  <motion.section className="app-inspection-window" role="dialog" aria-modal="false" aria-labelledby={`app-${kind}-title`} data-no-particle-burst
   initial={{y:reduced?0:9}} animate={{y:0}} exit={{y:reduced?0:5}} transition={{duration:reduced ? 0.1 : .38,ease}}>
   <header className="app-window-header"><div><p className="app-technical-label">APPLICATION SHOWCASE / 06</p><h2 id={`app-${kind}-title`}>{title} <span>/ {subtitle}</span></h2></div><button ref={closeRef} className="app-showcase-button" onClick={onClose}>Close <i aria-hidden="true">×</i></button></header>
   {children}
  </motion.section>
 </motion.div>;
}
function CinematicFilm({onClose,reduced}){
 const closeRef=useRef(null),[failed,setFailed]=useState(false);
 useLayoutEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);useEscape(onClose);
 return <ShowcaseWindow title="Unity in action" subtitle="Cinematic film" kind="video" onClose={onClose} closeRef={closeRef} reduced={reduced}>
  <div className="app-film-content">{APPLICATION_FILM.src&&!failed?<video controls playsInline preload="metadata" poster={APPLICATION_FILM.poster||undefined} onError={()=>setFailed(true)}><source src={APPLICATION_FILM.src}/></video>:<div className="app-film-reserved"><span className="app-film-orbit" aria-hidden="true">▷</span><p className="app-technical-label">CINEMATIC FILM / {failed?'UNAVAILABLE':'MEDIA PENDING'}</p><h3>{APPLICATION_FILM.title}</h3><p>{APPLICATION_FILM.description}</p><small>{failed?'The film could not be loaded. Please close this view and try again later.':'No video is connected yet. No playback or loading progress is simulated.'}</small></div>}</div>
 </ShowcaseWindow>;
}
export default function ApplicationShowcase({intro,onNavigate}){
 const reduced=useCalmMotion(),[revealed,setRevealed]=useState(false),[mode,setMode]=useState(null),[leaving,setLeaving]=useState(false),lastTrigger=useRef(null),wasBusy=useRef(false),interfaceTrigger=useRef(null);
 const busy=Boolean(mode||leaving);
 useLayoutEffect(()=>{if(revealed)interfaceTrigger.current?.focus({preventScroll:true});},[revealed]);
 const open=(next,event)=>{if(busy)return;lastTrigger.current=event.currentTarget;setMode(next);};
 const close=useCallback(()=>{setLeaving(true);setMode(null);},[]);
 const finishClose=()=>setLeaving(false);
 useLayoutEffect(()=>{if(!busy&&wasBusy.current)lastTrigger.current?.focus({preventScroll:true});wasBusy.current=busy;},[busy]);
 return <MotionConfig reducedMotion={reduced?'always':'never'}>
  <section className={`chapter-presentation app-showcase${revealed?' is-showcase':' is-intro'}`} data-showcase-phase={revealed?'showcase':'intro'} data-chapter-intro="application" aria-label="Application introduction" data-no-particle-burst inert={busy} style={busy?{visibility:'hidden'}:undefined} onWheel={e=>e.stopPropagation()}>
   <motion.div layout={reduced?false:'position'} transition={{duration:reduced?0:.7,ease}} className={revealed?'app-showcase-intro app-revealed-intro':'app-original-intro chapter-editorial editorial-center current-entry-controls'}>
    {!revealed?<EditorialText {...intro}><EditorialCTA onClick={()=>setRevealed(true)}>{intro.cta}</EditorialCTA></EditorialText>:<div className="app-experience-copy">
     <p className="app-technical-label">CHAPTER 06</p><h2>Application</h2><p className="app-experience-subtitle">THE UNITY EXPERIENCE</p><span className="app-experience-rule"/>
     <p className="app-experience-description">A custom Power Apps solution that brings project management, funding, and workflow coordination together in a single, integrated experience.</p>
     <ul className="app-capability-notes">{[
      ['ecosystem','Unified Workflows','From District to Central Office'],
      ['people','Role-Based Access','District, MPO, and Central Office'],
      ['visibility','Real-Time Visibility','Projects, funding, and status'],
      ['automation','Integrated Automation','Data, assignments, and communications'],
     ].map(([icon,title,text])=><li key={title}><ActionSymbol kind={icon}/><div><b>{title}</b><span>{text}</span></div></li>)}</ul>
    </div>}
   </motion.div>
   {revealed&&<>
   <div className="app-showcase-actions">
    <button ref={interfaceTrigger} className="app-showcase-card" onClick={e=>open('library',e)} aria-haspopup="dialog"><ActionSymbol kind="library"/><div><p className="app-technical-label">APPLICATION SHOWCASE</p><h3>Unity Interface</h3><p>Explore {APPLICATION_FEATURES.length} real application capabilities through the feature library.</p></div><i aria-hidden="true">↗</i></button>
    <button className="app-showcase-card" onClick={e=>open('guided',e)} aria-haspopup="dialog"><ActionSymbol kind="demo"/><div><p className="app-technical-label">GUIDED WALKTHROUGH</p><h3>Guided Demo</h3><p>Explore real Unity screens and follow District and Central Office workflows.</p></div><i aria-hidden="true">↗</i></button>
    <button className="app-showcase-card" onClick={()=>onNavigate(6)}><ActionSymbol kind="ecosystem"/><div><p className="app-technical-label">THE UNITY ECOSYSTEM</p><h3>Connected Capabilities</h3><p>Continue into the connected ecosystem of data, automation and reporting.</p></div><i aria-hidden="true">↗</i></button>
   </div>
   <div className="app-showcase-film"><p className="app-technical-label">EXPLORE THE APPLICATION</p><button className="app-film-action" onClick={e=>open('video',e)} aria-haspopup="dialog"><span className="app-film-play" aria-hidden="true">▷</span><span>Watch Unity in Action</span><i aria-hidden="true">↗</i></button><small>Cinematic film / Media pending</small></div>
   </>}
  </section>
  {createPortal(<AnimatePresence onExitComplete={finishClose}>{mode==='library'?<FeatureLibrary key="library" onClose={close} reduced={reduced}/>:mode==='video'?<CinematicFilm key="video" onClose={close} reduced={reduced}/>:mode==='guided'?<UnityGuidedTour key="guided" onClose={close} reduced={reduced}/>:null}</AnimatePresence>,document.body)}
 </MotionConfig>;
}
