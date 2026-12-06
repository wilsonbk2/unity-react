import PresentationUtilities from './PresentationUtilities.jsx';
import { useEffect, useState } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { getSceneAtProgress } from '../scenes/sceneRegistry';
import unityLogo from '../assets/unity-enterprise-system.png';
// The original 500px raster's alpha is used unchanged; the viewBox crops only
// empty margins. A mask reveal preserves the logo rather than inventing strokes.
function UnityBrand({ progress }) {
  const [brand,setBrand]=useState(()=>{
    const visible=getSceneAtProgress(progress.get()).id!=='home';
    return {visible,started:visible,settled:visible&&window.matchMedia('(prefers-reduced-motion:reduce)').matches};
  });
  useMotionValueEvent(progress,'change',value=>{
    const visible=getSceneAtProgress(value).id!=='home';
    setBrand(previous=>({...previous,visible,started:previous.started||visible,
      settled:previous.settled||(visible&&window.matchMedia('(prefers-reduced-motion:reduce)').matches)}));
  });
  useEffect(()=>{
    const reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
    const change=()=>{if(reduced.matches)setBrand(previous=>previous.started?{...previous,settled:true}:previous);};
    reduced.addEventListener('change',change);
    return()=>reduced.removeEventListener('change',change);
  },[]);
  return <div className={`unity-brand${brand.visible?' is-visible':''}${brand.started&&!brand.settled?' is-writing':''}`}
    aria-hidden={!brand.visible} data-no-particle-burst data-reveal-started={brand.started} data-reveal-settled={brand.settled}>
    <svg viewBox="41 162 435 219" role="img" aria-label="Unity Enterprise System">
      <defs>
        <mask id="unity-brand-alpha" maskUnits="userSpaceOnUse" x="41" y="162" width="435" height="219" style={{maskType:'alpha'}}>
          <image href={unityLogo} width="500" height="500" />
        </mask>
        <linearGradient id="unity-brand-palette" x1="0" y1="0" x2="0" y2="1">
          <stop className="unity-brand-light" offset="0" />
          <stop className="unity-brand-accent" offset=".75" />
        </linearGradient>
      </defs>
      <g mask="url(#unity-brand-alpha)">
        <g className="unity-brand-ink" onAnimationEnd={event=>{
          if(event.animationName==='unity-brand-write')setBrand(previous=>({...previous,settled:true}));
        }}>
          <rect x="41" y="162" width="435" height="219" fill="url(#unity-brand-palette)" />
          <rect className="unity-brand-penlight" x="20" y="162" width="20" height="219" />
        </g>
      </g>
    </svg>
  </div>;
}

export default function JourneyControls({ progress }) {
  return <>
    <UnityBrand progress={progress} />
    <div className="journey-watermark">Authored by Brad Wilson</div>
    <PresentationUtilities />
  </>;
}
