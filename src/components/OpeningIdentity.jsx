import { useEffect, useState } from 'react';
import unityLogo from '../assets/unity-enterprise-system.png';
/** Recolors the supplied raster's real alpha and color channels. The signature
 * mask isolates warm original ink; no replacement logo paths are fabricated. */
export default function OpeningIdentity({ active }) {
  const [started,setStarted]=useState(active);
  const [settled,setSettled]=useState(()=>window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  if(active&&!started)setStarted(true);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion:reduce)');
    const settle=()=>{if(media.matches)setSettled(true);};
    media.addEventListener('change',settle);
    return()=>media.removeEventListener('change',settle);
  },[]);
  return <div className={`unity-opening-hero${active?' is-visible':''}${started&&!settled?' is-writing':''}`}
    aria-hidden={!active} data-reveal-settled={settled}>
    <span className="unity-opening-hero__eyebrow">INTRODUCING<span /></span>
    <svg className="opening-identity" viewBox="31 152 455 239" role="img" aria-label="VDOT Unity">
      <defs>
        <mask id="opening-logo-alpha" maskUnits="userSpaceOnUse" x="31" y="152" width="455" height="239" style={{maskType:'alpha'}}>
          <image href={unityLogo} width="500" height="500" />
        </mask>
        <filter id="opening-signature-ink" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2 0 -2 0 0" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <mask id="opening-signature-alpha" maskUnits="userSpaceOnUse" x="31" y="152" width="455" height="239" style={{maskType:'alpha'}}>
          <image href={unityLogo} width="500" height="500" filter="url(#opening-signature-ink)" />
        </mask>
        <linearGradient id="opening-metal" x1="0" y1="0" x2=".3" y2="1">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".38" stopColor="#DADBE5" />
          <stop offset=".65" stopColor="var(--theme-highlight,#F1EBFF)" /><stop offset="1" stopColor="#6D6A80" />
        </linearGradient>
        <linearGradient id="opening-script" x1="0" y1="0" x2=".7" y2="1">
          <stop offset="0" stopColor="var(--theme-highlight,#F1EBFF)" />
          <stop offset=".48" stopColor="var(--theme-accent,#A78BFA)" />
          <stop offset=".83" stopColor="var(--theme-secondary,#C0A3EE)" />
          <stop offset="1" stopColor="var(--theme-accent,#A78BFA)" />
        </linearGradient>
        <linearGradient id="opening-light"><stop stopColor="white" stopOpacity="0" /><stop offset=".5" stopColor="white" stopOpacity=".8" /><stop offset="1" stopColor="white" stopOpacity="0" /></linearGradient>
      </defs>
      <g className="opening-identity__ink" onAnimationEnd={e=>{if(e.animationName==='opening-identity-write')setSettled(true);}}>
        <g mask="url(#opening-logo-alpha)"><rect x="41" y="162" width="435" height="219" fill="url(#opening-metal)" /></g>
        <g className="opening-identity__signature" mask="url(#opening-signature-alpha)"><rect x="41" y="162" width="435" height="219" fill="url(#opening-script)" /></g>
        <g mask="url(#opening-logo-alpha)"><rect className="opening-identity__light" x="0" y="162" width="28" height="219" fill="url(#opening-light)" /></g>
      </g>
    </svg>
    <h1><span />ENTERPRISE SYSTEM<span /></h1>
  </div>;
}
