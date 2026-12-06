import { useEffect, useId, useRef, useState } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { getSceneAtProgress, STORY_CHAPTERS } from '../scenes/sceneRegistry';
import './ConstellationNavigation.css';

const points = STORY_CHAPTERS.map((_, i) => [24 + i * 47, [25,37,24,36,25,37,24][i]]);
const trail = nodes => nodes.map(p => p.join(',')).join(' ');
const indexAt = value => STORY_CHAPTERS.findIndex(c => c.id === getSceneAtProgress(value).id);
function NodeAura() {
  const ink = useId();
  return <svg className="circuit-aura" x="-10" y="-10" width="64" height="64" viewBox="0 0 44 44">
    <defs>
      <linearGradient id={ink} x1="0" y1="0" x2="0" y2="1">
        <stop className="circuit-flame-tip" offset="0" stopOpacity=".45" />
        <stop className="circuit-flame-accent" offset=".38" stopOpacity=".83" />
        <stop className="circuit-flame-luminous" offset=".72" stopOpacity="1" />
        <stop className="circuit-flame-secondary" offset="1" stopOpacity=".14" />
      </linearGradient>
      <linearGradient id={`${ink}-fold`} x1="0" y1="0" x2="0" y2="1">
        <stop className="circuit-flame-tip" offset="0" stopOpacity=".48" />
        <stop className="circuit-flame-secondary" offset=".38" stopOpacity=".83" />
        <stop className="circuit-flame-accent" offset=".72" stopOpacity=".96" />
        <stop className="circuit-flame-secondary" offset="1" stopOpacity=".14" />
      </linearGradient>
      <linearGradient id={`${ink}-falloff`} gradientUnits="userSpaceOnUse" x1="0" y1="31" x2="0" y2="34">
        <stop offset="0" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
      <mask id={`${ink}-label`} maskUnits="userSpaceOnUse" x="0" y="0" width="44" height="44">
        <rect width="44" height="44" fill={`url(#${ink}-falloff)`} />
      </mask>
    </defs>
    <g mask={`url(#${ink}-label)`}>
      <path className="circuit-flame circuit-flame-veil" fill={`url(#${ink}-fold)`}
        d="M10 16.3C10.74 15.56 11.56 14.03 12.22 13.26C12.88 12.5 13.82 11.67 14.46 11.11C15.11 10.56 16 10.14 16.59 9.52C17.18 8.91 17.95 7.88 18.47 6.94C18.98 6 19.62 3.32 20.08 3.17C20.53 3.02 21.06 5.26 21.53 5.92C22 6.59 22.69 7.37 23.24 7.66C23.8 7.94 24.65 8.06 25.29 7.86C25.93 7.66 26.88 6.19 27.57 6.3C28.25 6.42 29.23 7.6 29.91 8.64C30.59 9.69 31.52 12.11 32.16 13.35C32.8 14.6 33.81 16.2 34.23 17.04C34.65 17.87 34.9 18.21 35 19C35.1 19.79 35.06 21.27 34.89 22.36C34.72 23.44 34.19 25.13 33.84 26.32C33.48 27.52 33.2 29.37 32.48 30.41C31.75 31.45 30.47 32.69 28.95 33.35C27.44 34.01 24.2 34.86 22.22 34.87C20.25 34.89 17.19 34.05 15.61 33.45C14.03 32.85 12.58 31.75 11.53 30.81C10.48 29.86 9.2 28.28 8.51 27.06C7.82 25.85 7.05 23.88 6.87 22.58C6.68 21.27 6.78 19.2 7.25 18.27C7.71 17.34 9.26 17.04 10 16.3Z" />
      <path className="circuit-flame circuit-flame-body" fill={`url(#${ink})`}
        d="M11.1 17.86C11.68 17.24 12.45 15.4 12.97 14.54C13.5 13.69 14.18 12.7 14.65 12.08C15.13 11.46 15.73 10.94 16.17 10.34C16.62 9.75 17.2 8.86 17.66 8.04C18.13 7.23 18.77 4.93 19.31 4.85C19.84 4.77 20.62 7.02 21.26 7.5C21.9 7.99 22.93 8.03 23.63 8.14C24.32 8.26 25.29 7.92 25.95 8.28C26.61 8.65 27.48 10.01 28.07 10.59C28.66 11.18 29.41 11.67 29.93 12.24C30.46 12.81 31.12 13.68 31.62 14.46C32.11 15.24 32.71 16.73 33.26 17.51C33.81 18.3 35.03 18.91 35.35 19.77C35.66 20.62 35.69 22.24 35.41 23.26C35.12 24.29 34.09 25.72 33.45 26.67C32.81 27.61 31.9 28.83 31.11 29.67C30.31 30.51 29.44 31.71 28.08 32.33C26.72 32.96 23.71 33.87 21.9 33.92C20.1 33.98 17.31 33.22 15.91 32.7C14.5 32.18 13.22 31.17 12.41 30.42C11.61 29.67 10.93 28.65 10.48 27.62C10.04 26.58 9.62 24.74 9.41 23.42C9.2 22.11 8.84 19.58 9.09 18.75C9.34 17.93 10.53 18.48 11.1 17.86Z" />
      <path className="circuit-flame circuit-flame-core" fill={`url(#${ink})`}
        d="M11.6 18.84C11.8 18.17 12.65 16.21 13.1 15.16C13.54 14.1 14.15 12.68 14.63 11.69C15.11 10.69 15.79 8.74 16.33 8.42C16.87 8.1 17.68 9.2 18.29 9.52C18.9 9.85 19.81 10.37 20.47 10.59C21.12 10.81 22.1 11.01 22.71 11.01C23.31 11.01 24.05 10.7 24.55 10.6C25.05 10.51 25.65 10.19 26.08 10.4C26.51 10.6 27.03 11.55 27.44 11.96C27.84 12.37 28.38 12.73 28.81 13.17C29.24 13.61 29.86 14.26 30.34 14.93C30.82 15.61 31.57 17.07 32.06 17.73C32.55 18.38 33.21 18.47 33.64 19.34C34.08 20.22 34.99 22.45 35.01 23.64C35.02 24.84 34.31 26.49 33.75 27.41C33.2 28.32 32.16 29.11 31.26 29.81C30.36 30.5 29.08 31.58 27.69 32.1C26.29 32.63 23.52 33.39 21.81 33.35C20.1 33.3 17.55 32.38 16.1 31.78C14.65 31.18 12.79 29.96 11.99 29.28C11.2 28.6 10.86 27.98 10.71 27.16C10.56 26.33 10.85 24.82 10.99 23.71C11.14 22.61 11.61 20.4 11.7 19.68C11.79 18.96 11.39 19.51 11.6 18.84Z" />
    </g>
  </svg>;
}

function NodeMark({ number, active }) {
  return <span className="circuit-emblem" aria-hidden="true"><svg viewBox="0 0 44 44" fill="none">
    {active && <NodeAura />}
    <circle className="circuit-node-ring" cx="22" cy="22" r="11.5" />
    <circle className="circuit-orbit" cx="22" cy="22" r="13.8" pathLength="100" />
    <text x="22" y="22" dy=".35em" textAnchor="middle">{number}</text>
  </svg></span>;
}

export default function StoryNavigation({ progress, onNavigate }) {
  const [current, setCurrent] = useState(() => indexAt(progress.get()));
  const [chooser, setChooser] = useState(false);
  const [pulse, setPulse] = useState(null);
  const root = useRef(null), toggle = useRef(null), popup = useRef(null), serial = useRef(0), ownsFocus = useRef(false);
  const close = (restore = false) => { setChooser(false); if (restore) toggle.current?.focus({ preventScroll: true }); };
  useMotionValueEvent(progress, 'change', value => {
    const next = indexAt(value);
    setCurrent(next);
    setChooser(false);
    if (popup.current?.contains(document.activeElement)) toggle.current?.focus({ preventScroll: true });
  });
  useEffect(() => {
    if (!chooser) return undefined;
    popup.current?.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    const outside = event => { if (!root.current?.contains(event.target)) { ownsFocus.current = false; setChooser(false); } };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [chooser]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width:701px)');
    const change = () => {
      if (!desktop.matches) return;
      const restore = ownsFocus.current || popup.current?.contains(document.activeElement) || toggle.current === document.activeElement;
      setChooser(false);
      if (restore) root.current?.querySelector('.circuit-desktop [aria-current="page"]')?.focus({ preventScroll: true });
    };
    desktop.addEventListener('change', change);
    return () => desktop.removeEventListener('change', change);
  }, []);
  const choose = (event, index) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const step = index >= current ? 1 : -1, route = [];
    for (let i = current; ; i += step) { route.push(points[i]); if (i === index) break; }
    setPulse(route.length > 1 ? { route, key: ++serial.current } : null);
    close(chooser);
    onNavigate(index);
  };
  const link = (chapter, i, mobile = false) => <a key={chapter.id} href={chapter.hash || '#'}
    className={`navigation-chapter circuit-link ${i < current ? 'is-previous' : i === current ? 'is-current' : 'is-future'}`}
    style={mobile ? undefined : { left: `${points[i][0]-24}px`, top: `${points[i][1]-24}px` }}
    aria-label={`${i+1}. ${chapter.title}`} aria-current={i === current ? 'page' : undefined}
    onClick={event => choose(event, i)}>
    <NodeMark number={i+1} active={i === current} /><span className="circuit-label">{chapter.title}</span>
  </a>;
  return <nav ref={root} className="constellation-navigation" data-chapter={STORY_CHAPTERS[current].id} aria-label="Journey chapters" data-no-particle-burst
    onFocusCapture={() => { ownsFocus.current = true; }}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Escape' && chooser) { event.preventDefault(); close(true); }
      // Ordinary Tab order is retained; arrows move between chapter links.
      const links = [...event.currentTarget.querySelectorAll(chooser ? '.circuit-popup a' : '.circuit-desktop a')];
      const at = links.indexOf(document.activeElement);
      if (at >= 0 && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length-1 : (at + (['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1) + links.length) % links.length;
        links[next]?.focus({ preventScroll: true });
      }
    }} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) { ownsFocus.current = false; if (chooser) close(); } }}>
    <div className="circuit-desktop">
      <svg className="circuit-trails" viewBox="0 0 330 85" fill="none" aria-hidden="true">
        {points.slice(1).map((p,i) => <polyline key={i} points={trail([points[i],p])} className={`circuit-segment${i < current ? ' is-reached' : ''}`} />)}
        {points.slice(1).map((p,i) => <circle key={`star-${i}`} cx={(p[0]+points[i][0])/2} cy={(p[1]+points[i][1])/2} r=".7" className={`circuit-trail-star${i < current ? ' is-reached' : ''}`} />)}
        {pulse && <polyline key={pulse.key} points={trail(pulse.route)} className="circuit-travel" pathLength="100" onAnimationEnd={() => setPulse(null)} />}
      </svg>
      {STORY_CHAPTERS.map((c,i) => link(c,i))}
    </div>
    <button ref={toggle} className="circuit-chooser" type="button" aria-haspopup="dialog" aria-expanded={chooser} aria-controls="circuit-chapter-popup"
      onClick={() => setChooser(value => !value)}><span>{String(current+1).padStart(2,'0')}</span> {STORY_CHAPTERS[current].title}<span aria-hidden="true">⌄</span></button>
    {chooser && <div ref={popup} id="circuit-chapter-popup" className="circuit-popup" role="dialog" aria-labelledby="circuit-popup-title">
      <div id="circuit-popup-title" className="circuit-popup-title">Explore the journey</div>
      {STORY_CHAPTERS.map((c,i) => link(c,i,true))}
      <button type="button" className="circuit-popup-close" onClick={() => close(true)}>Close chapters</button>
    </div>}
  </nav>;
}
