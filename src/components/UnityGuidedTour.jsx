import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GUIDED_TOUR_MODULES } from '../content/guidedTourData.js';
import './UnityGuidedTour.css';

const format = value => String(value).padStart(2, '0');

function Arrow({ direction = 'forward', className }) {
  const paths = { back: 'M14 8H2m0 0 5-5M2 8l5 5', forward: 'M2 8h12m0 0-5-5m5 5-5 5', open: 'M3 13 13 3M6 3h7v7' };
  return <svg className={className} aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"
    fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[direction]} />
  </svg>;
}

function TourScreen({ step, active, setActive, zoom, setZoom }) {
  const [failed, setFailed] = useState(false);
  const viewport = useRef(null);
  const { asset, hotspots } = step;

  useLayoutEffect(() => {
    if (viewport.current) viewport.current.scrollTo(0, 0);
  }, [zoom]);

  return <figure className="gt-figure">
    <div className="gt-screen-bar">
      <span><i aria-hidden="true" /> Unity application · Curated screen</span>
      <button type="button" className="gt-button gt-zoom" aria-pressed={zoom}
        onClick={() => setZoom(value => !value)} disabled={!asset.src || failed}>
        {zoom ? 'Fit screen' : 'Inspect detail'}
      </button>
    </div>
    {!asset.src || failed ? <div className="gt-missing" role="status">
      Screen unavailable. Explore the step notes or continue to another screen.
    </div> : <div ref={viewport} className={'gt-screen-scroll' + (zoom ? ' is-zoomed' : '')}
      tabIndex={zoom ? 0 : undefined} aria-label={zoom ? 'Enlarged application screen. Scroll to inspect.' : undefined}
      role={zoom ? 'region' : undefined}>
      <div className="gt-screen" style={{
        '--gt-ratio': asset.width / asset.height,
        '--gt-native-width': asset.width + 'px',
      }}>
        <img src={asset.src} width={asset.width} height={asset.height} alt={step.title + ' · Unity application screen'}
          decoding="async" draggable="false" onError={() => setFailed(true)} />
        {hotspots.map(({ label, region: [left, top, width, height] }, index) => <button
          className="gt-hotspot" type="button" key={label}
          style={{ left: left + '%', top: top + '%', width: width + '%', height: height + '%' }}
          aria-label={'Inspect ' + label} aria-pressed={active === index} aria-controls="gt-context"
          onClick={() => setActive(index)}>
          <span aria-hidden="true">{index + 1}</span>
        </button>)}
      </div>
    </div>}
    <figcaption>{asset.source}{zoom && !failed ? ' · Scroll to see more of the enlarged screen.' : ''}</figcaption>
  </figure>;
}

export default function UnityGuidedTour({ onClose, reduced }) {
  const [selection, setSelection] = useState(null);
  const [active, setActive] = useState(null);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef(null);
  const body = useRef(null);
  const heading = useRef(null);
  const lastModule = useRef(null);
  const homeButtons = useRef(new Map());
  const module = GUIDED_TOUR_MODULES.find(item => item.id === selection?.id);
  const position = selection?.step ?? 0;
  const step = module?.steps[position];

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useLayoutEffect(() => {
    if (body.current) body.current.scrollTo(0, 0);
    const lastTile = step ? null : homeButtons.current.get(lastModule.current);
    const focusTarget = lastTile ?? heading.current;
    lastTile?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    focusTarget?.focus({ preventScroll: true });
  }, [step]);

  function go(id, index = 0) {
    if (id) lastModule.current = id;
    setActive(null);
    setZoom(false);
    setSelection(id ? { id, step: index } : null);
  }

  function move(delta) {
    if (!module) return;
    const next = position + delta;
    if (next >= 0 && next < module.steps.length) go(module.id, next);
  }

  function handleKeys(event) {
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey || !module ||
        event.target.closest('select, .gt-screen-scroll.is-zoomed')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  const hotspot = active === null ? null : step?.hotspots[active];

  return <motion.dialog ref={dialog} className="unity-guided-tour" aria-labelledby="gt-title" aria-describedby="gt-disclosure"
    data-application-mode="guided" data-no-particle-burst
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    transition={{ duration: reduced ? 0 : .24, ease: [.2, .78, .24, 1] }}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onKeyDown={handleKeys} onWheel={event => event.stopPropagation()}>
    <header className="gt-header">
      <div><p className="gt-kicker">Application / 06 · Guided demo</p><h2 id="gt-title">EXPLORE UNITY</h2></div>
      <button type="button" className="gt-button" onClick={onClose} aria-label="Close guided demo">Close <span aria-hidden="true">×</span></button>
    </header>

    {step && <nav className="gt-toolbar" aria-label="Walkthrough navigation">
      <button type="button" className="gt-button" onClick={() => go(null)}><Arrow direction="back" />Demo home</button>
      <select aria-label="Jump to a module" value={module.id} onChange={event => go(event.target.value)}>
        {GUIDED_TOUR_MODULES.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      <div className="gt-progress" aria-live="polite">
        <span>Step {format(position + 1)} / {format(module.steps.length)}</span>
        <progress aria-label="Module progress" value={position + 1} max={module.steps.length} />
      </div>
    </nav>}

    <div className="gt-body" ref={body}>
      {!step ? <section className="gt-home">
        <h3 tabIndex={-1} ref={heading}>An interactive look inside the enterprise platform.</h3>
        <p>Choose a workflow or explore a feature. Select the highlighted areas to learn what each part of the screen does.</p>
        <div className="gt-modules">
          {GUIDED_TOUR_MODULES.map((item, index) => <button type="button" className="gt-module"
            key={item.id} ref={node => {
              if (node) homeButtons.current.set(item.id, node);
              else homeButtons.current.delete(item.id);
            }} onClick={() => go(item.id)}>
            <span className="gt-module-type"><span>{format(index + 1)} / {item.type}</span><span>{item.steps.length} {item.steps.length === 1 ? 'step' : 'steps'}</span></span>
            <strong>{item.title}</strong>
            <span className="gt-module-summary">{item.summary}</span>
            <Arrow direction="open" className="gt-module-arrow" />
          </button>)}
        </div>
      </section> : <div key={module.id + '/' + step.id} className="gt-step">
        <TourScreen step={step} active={active} setActive={setActive} zoom={zoom} setZoom={setZoom} />
        <section className="gt-step-copy">
          <p className="gt-kicker">{step.perspective}</p>
          <h3 tabIndex={-1} ref={heading}>{step.title}</h3>
          <p>{step.description}</p>
          {step.note && <p className="gt-note">{step.note}</p>}
          <div className="gt-context" id="gt-context" aria-live="polite" aria-atomic="true">
            <strong>{hotspot?.label ?? 'Explore the highlighted areas'}</strong>
            <p>{hotspot?.detail ?? 'Select a numbered area to see what it does, or continue to the next step.'}</p>
          </div>
          <div className="gt-point-list" role="group" aria-label="Screen highlights">
            {step.hotspots.map(({ label }, index) => <button type="button" className="gt-point"
              key={label} aria-pressed={active === index} aria-controls="gt-context"
              onClick={() => setActive(index)}><span aria-hidden="true">{index + 1}. </span>{label}</button>)}
          </div>
        </section>
      </div>}
    </div>

    <footer className="gt-footer">
      <small id="gt-disclosure">Interactive walkthrough using curated application screens. No live Unity data or actions.</small>
      {step && <div className="gt-step-actions">
        <button type="button" className="gt-button" disabled={position === 0} onClick={() => move(-1)}><Arrow direction="back" />Previous</button>
        {position + 1 < module.steps.length
          ? <button type="button" className="gt-button gt-primary" onClick={() => move(1)}>Next step <Arrow /></button>
          : <button type="button" className="gt-button gt-primary" onClick={() => go(null)}>Finish module <Arrow direction="open" /></button>}
      </div>}
    </footer>
  </motion.dialog>;
}
