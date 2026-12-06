import { createPortal } from 'react-dom';
import { useLayoutEffect,useRef,useState } from 'react';
import { AnimatePresence,motion,useReducedMotion } from 'motion/react';
import BackgroundControls from './BackgroundControls.jsx';
import { FOUNDATION_PILLARS,FOUNDATION_STORY } from '../content/foundationStory.js';
import { CHAPTER_INTRODUCTIONS } from '../content/chapterIntroductions.js';
import { EditorialText,EditorialCTA } from './EditorialElements.jsx';
import SceneLineStudy from './SceneLineStudy.jsx';
import './FoundationStory.css';

function OrbitControl() {
  return <span className="foundation-orbit" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none">
      <circle className="foundation-orbit-disc" cx="24" cy="24" r="21" />
      <circle className="foundation-orbit-ring" cx="24" cy="24" r="20" />
      <circle className="foundation-orbit-trace" cx="24" cy="24" r="20" pathLength="100" />
      <path className="foundation-plus-horizontal" d="M18 24h12" />
      <path className="foundation-plus-vertical" d="M24 18v12" />
    </svg>
  </span>;
}

// Only text glyph runs and controls need to intercept pointer input. The
// surrounding document layout leaves the native scene pointer handler alone.
function PillarCopy({ children }) {
  return <span className="foundation-selectable" data-no-particle-burst>{children}</span>;
}

function PillarStudy({ open }) {
  const reduced = useReducedMotion();
  return <div className="foundation-study-slot" aria-hidden="true">
    <AnimatePresence mode="wait">
      {open && <motion.div key={open} className="foundation-study"
        initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
        transition={{duration:reduced ? 0 : .21,ease:'easeInOut'}}>
        <SceneLineStudy study={open}/>
      </motion.div>}
    </AnimatePresence>
  </div>;
}

// Leaving unmounts the visit, so a return starts with closed rows.
export default function FoundationStory(){
  const [stage,setStage]=useState(0),[open,setOpen]=useState(null);
  const heading=useRef(null),previousStage=useRef(0),reading=useRef(null);
  // Foundation owns a short, real document while it is settled. Set its
  // reading origin before paint; the canvas remains sticky during this move.
  useLayoutEffect(()=>{
    window.scrollTo({top:0,behavior:'instant'});
    const root=reading.current;
    let scrolled=false;
    const updateRail=()=>{
      const next=window.scrollY>18;
      if(next===scrolled)return;
      scrolled=next;
      root?.toggleAttribute('data-reading-scrolled',next);
    };
    updateRail();
    window.addEventListener('scroll',updateRail,{passive:true});
    return ()=>window.removeEventListener('scroll',updateRail);
  },[]);
  useLayoutEffect(()=>{
    if(stage!==previousStage.current)heading.current?.focus({preventScroll:true});
    previousStage.current=stage;
  },[stage]);
  const intro=CHAPTER_INTRODUCTIONS.foundation;
  const beat=stage?FOUNDATION_STORY[stage-1]:null;
  return <>
    <section ref={reading} className="chapter-presentation foundation-experience" aria-label="Foundation: the vision behind Unity" data-chapter-intro="foundation">
      <div className="foundation-story-column">
      <article key={stage} className="foundation-guided-story" data-story-stage={stage} id="foundation-guided-story" data-no-particle-burst>
        <EditorialText eyebrow={stage?`Building Block ${stage} / ${beat.stage}`:intro.eyebrow}
          title={beat?.title||intro.title} description={beat?.paragraphs||intro.description} headingRef={heading}>
          <div className="foundation-story-actions">
          {stage>0&&<button type="button" className="editorial-cta foundation-story-back" aria-controls="foundation-guided-story" onClick={()=>setStage(current=>Math.max(0,current-1))}><span aria-hidden="true">←</span>Back</button>}
          {stage<3?<EditorialCTA controls="foundation-guided-story" onClick={()=>setStage(current=>Math.min(3,current+1))}>
            {stage===0?'Find Out Why':`Continue to Building Block ${stage+1}`}
          </EditorialCTA>:<p className="foundation-story-complete">Three building blocks. One connected foundation.</p>}
          </div>
        </EditorialText>
      </article>
      <PillarStudy open={open}/>
      </div>
      <aside className="foundation-pillars" role="region" aria-labelledby="foundation-pillars-title">
        <div className="foundation-pillars-heading"><p className="editorial-eyebrow"><PillarCopy>The architectural pillars</PillarCopy></p><h2 id="foundation-pillars-title"><PillarCopy>Five enduring principles.</PillarCopy></h2></div>
        <div className="foundation-pillar-list">
          {FOUNDATION_PILLARS.map((pillar,index)=><div className={`foundation-pillar${open===pillar.id?' is-open':''}`} key={pillar.id}>
            <h3><button type="button" id={`foundation-trigger-${pillar.id}`} aria-expanded={open===pillar.id} aria-controls={`foundation-panel-${pillar.id}`}
              onClick={()=>setOpen(current=>current===pillar.id?null:pillar.id)}>
              <span className="foundation-pillar-number" aria-hidden="true">0{index+1}</span>
              <span className="foundation-pillar-heading">{pillar.title}</span>
              <OrbitControl />
            </button></h3>
            <div className="foundation-pillar-reveal" aria-hidden={open!==pillar.id} inert={open!==pillar.id}><div className="foundation-pillar-content">
              <section id={`foundation-panel-${pillar.id}`} role="region" aria-labelledby={`foundation-trigger-${pillar.id}`}>
                <p className="foundation-pillar-summary"><PillarCopy>{pillar.summary}</PillarCopy></p><p><PillarCopy>{pillar.description}</PillarCopy></p>
                <ul>{pillar.examples.map(text=><li key={text}><PillarCopy>{text}</PillarCopy></li>)}</ul>
                {open===pillar.id&&<div className="foundation-study foundation-study--inline" aria-hidden="true"><SceneLineStudy study={pillar.id}/></div>}
              </section>
            </div></div>
          </div>)}
        </div>
      </aside>
    </section>
    {import.meta.env.DEV&&new URLSearchParams(location.search).get('author')==='1'&&createPortal(
      <div className="foundation-author-tools"><BackgroundControls progress={.12} foundationOnly/></div>,document.body)}
  </>;
}
