import { useEffect,useRef,useState,useSyncExternalStore } from 'react';
import { THEMES,getPresentation,subscribePresentation,setTheme,setQuality,qualityNotice } from '../presentation/preferences.js';
import '../presentation/presentation.css';
const titles={auto:'Auto',ultra:'Ultra',performance:'Performance'};
export default function PresentationUtilities() {
  const state=useSyncExternalStore(subscribePresentation,getPresentation,getPresentation);
  const [open,setOpen]=useState(null),root=useRef(null),trigger=useRef(null),panel=useRef(null);
  const close=(restore=false)=>{setOpen(null);if(restore)trigger.current?.focus({preventScroll:true});};
  const toggle=(kind,event)=>{trigger.current=event.currentTarget;setOpen(current=>current===kind?null:kind);};
  useEffect(()=>{
    if(!open)return undefined;
    if(open!=='audio')panel.current?.querySelector('input:checked')?.focus({preventScroll:true});
    const outside=event=>{if(!root.current?.contains(event.target))setOpen(null);};
    document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  return <div ref={root} className="journey-utilities" data-no-particle-burst onKeyDown={event=>{
    event.stopPropagation();if(event.key==='Escape'&&open){event.preventDefault();close(true);}
  }} onBlur={event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))close();}}>
    <button type="button" className="presentation-toggle" aria-label="Choose theme" aria-haspopup="dialog" aria-expanded={open==='theme'} aria-controls="presentation-theme" onClick={event=>toggle('theme',event)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 5a7 7 0 0 1 0 14Z"/></svg><span>Theme</span>
    </button>
    <button type="button" className="presentation-toggle quality-toggle" aria-label={`Quality: ${titles[state.quality]}${state.quality==='auto'?' — '+titles[state.resolvedQuality]:''}`} aria-haspopup="dialog" aria-expanded={open==='quality'} aria-controls="presentation-quality" onClick={event=>toggle('quality',event)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h3V11H5Zm6 0h3V7h-3Zm6 0h3V4h-3Z"/></svg><span>Quality<small aria-live="polite">{titles[state.quality]}{state.quality==='auto'?' · '+titles[state.resolvedQuality]:''}</small></span>
    </button>
    <div className="journey-audio">
      <button type="button" aria-label="Audio information" aria-expanded={open==='audio'} aria-controls="journey-audio-status" onClick={event=>toggle('audio',event)}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Zm13 0 4 4m0-4-4 4" /></svg><span>Sound</span><small>Soon</small>
      </button>
      <div id="journey-audio-status" hidden={open!=='audio'}>Audio is not implemented yet.</div>
    </div>
    {open==='theme'&&<div ref={panel} className="presentation-popup" id="presentation-theme" role="dialog" aria-labelledby="theme-heading">
      <h2 id="theme-heading">Color palette</h2><div role="radiogroup" aria-label="Curated themes">
        {THEMES.map(t=><label className="presentation-option" key={t.id}>
          <input type="radio" name="unity-theme" value={t.id} checked={state.themeId===t.id} onChange={()=>setTheme(t.id)}/>
          <span>{t.name}</span><span className="palette-preview" aria-hidden="true">{[t.primary,t.secondary,t.highlight].map((color,i)=><i key={i} style={{background:color}}/>)}</span>
        </label>)}
      </div><p className="presentation-note">Seasonal color treatments. Artwork and dark-neutral surfaces retain their character.</p>
      <button className="presentation-close" type="button" onClick={()=>close(true)}>Close</button>
    </div>}
    {open==='quality'&&<div ref={panel} className="presentation-popup" id="presentation-quality" role="dialog" aria-labelledby="quality-heading">
      <h2 id="quality-heading">Rendering quality</h2><div role="radiogroup" aria-label="Rendering quality">
        {Object.entries(titles).map(([id,title])=><label className="presentation-option" key={id}><input type="radio" name="unity-quality" value={id} checked={state.quality===id} onChange={()=>setQuality(id)}/><span>{title}</span></label>)}
      </div><p className="presentation-note" role="status">{qualityNotice()}</p>
      <button className="presentation-close" type="button" onClick={()=>close(true)}>Close</button>
    </div>}
  </div>;
}
