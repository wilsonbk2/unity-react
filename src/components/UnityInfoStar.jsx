import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CHAOS_HOTSPOTS } from '../content/chaosHotspots.js';
import { getSceneFromHash } from '../scenes/sceneRegistry.js';
import './UnityInfoStar.css';

// The existing compact shell hides chapter links. Restore to a visible
// destination control, or to the main landmark until D7 adds mobile navigation.
function focusChapter(destination) {
  const target = [...document.querySelectorAll('.navigation-chapter[href]')]
    .find(link => getSceneFromHash(new URL(link.href).hash).id === destination
      && link.getClientRects().length > 0);
  if (target) { target.focus({ preventScroll: true }); return; }
  const main = document.querySelector('.story-shell');
  if (!main) return;
  if (!main.hasAttribute('tabindex')) {
    main.setAttribute('tabindex', '-1');
    main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
  }
  main.focus({ preventScroll: true });
}

export default function UnityInfoStar() {
  const [selected, setSelected] = useState(null);
  const feature = useRef(null), triggers = useRef(new Map()), heading = useRef(null);
  const ownsFocus = useRef(false);
  const topic = CHAOS_HOTSPOTS.find(item => item.id === selected);
  const close = () => { setSelected(null); triggers.current.get(selected)?.focus(); };
  useEffect(() => {
    if (!selected) return undefined;
    heading.current?.focus({ preventScroll: true });
    const onKey = event => {
      if (event.key === 'Escape') {
        event.preventDefault(); setSelected(null); triggers.current.get(selected)?.focus();
      }
    };
    const onNavigation = event => {
      const anchor = event.type === 'click' ? event.target.closest?.('.navigation-chapter[href]') : null;
      if (event.type === 'click' && !anchor) return;
      const destination = getSceneFromHash(anchor ? new URL(anchor.href).hash : window.location.hash).id;
      if (destination === 'chaos') return;
      setSelected(null);
      if (feature.current?.contains(document.activeElement) ||
          (selected && document.activeElement === document.body)) {
        focusChapter(destination);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onNavigation);
    document.addEventListener('click', onNavigation);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onNavigation);
      document.removeEventListener('click', onNavigation);
    };
  }, [selected]);
  useLayoutEffect(() => {
    const node = feature.current;
    const hadOpenCard = selected !== null;
    const outsidePointer = event => {
      if (!node?.contains(event.target)) ownsFocus.current = false;
    };
    document.addEventListener('pointerdown', outsidePointer, true);
    return () => {
      document.removeEventListener('pointerdown', outsidePointer, true);
      // Navigation unmounts this scene's content immediately, before its optical
      // fade completes. Never restore focus to a now-hidden outgoing star.
      if (node?.contains(document.activeElement) || ownsFocus.current || hadOpenCard) requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          const active = document.querySelector('.navigation-chapter[aria-current="page"]');
          focusChapter(getSceneFromHash(active ? new URL(active.href).hash : window.location.hash).id);
        }
      });
    };
  }, [selected]);
  return <div ref={feature} className="unity-star-feature" data-no-particle-burst
    onFocusCapture={() => { ownsFocus.current = true; }}
    onBlurCapture={event => {
      // inert/hidden removal can blur to BODY before React unmounts. Retain
      // ownership then, but release it when focus moves to another control.
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) ownsFocus.current = false;
    }}
    onKeyDown={event => {
      // Keep native Space activation and card scrolling local; StoryShell's
      // chapter shortcuts must not hijack controls inside this content region.
      if ([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) event.stopPropagation();
    }}>
    <div className="unity-legacy-stars" role="group" aria-label="Explore the legacy environment">
      {CHAOS_HOTSPOTS.map((item, index) => <button key={item.id}
        ref={node => { if (node) triggers.current.set(item.id, node); else triggers.current.delete(item.id); }}
        type="button" className={`unity-info-star${selected === item.id ? ' is-selected' : ''}`}
        style={{ '--star-x': `${item.x}%`, '--star-y': `${item.y}%`, '--float-delay': `${index * -1.7}s`, '--twinkle-time': `${6.7 + index * 0.79}s` }}
        aria-label={item.title} aria-expanded={selected === item.id} aria-controls="unity-star-card"
        onClick={() => selected === item.id ? close() : setSelected(item.id)}>
        <svg className="unity-north-star" viewBox="0 0 80 80" aria-hidden="true">
          <defs><radialGradient id={`celestial-${item.id}`}>
            <stop offset="0" stopColor="#eef6ff" stopOpacity="0.9" />
            <stop offset="0.12" stopColor="#afccff" stopOpacity="0.48" />
            <stop offset="0.4" stopColor="#899cea" stopOpacity="0.12" />
            <stop offset="1" stopColor="#7e79cc" stopOpacity="0" />
          </radialGradient></defs>
          <circle cx="40" cy="40" r="37" fill={`url(#celestial-${item.id})`} />
          <path className="unity-star-rays" d="M40 15 40.9 39.1 62 40 40.9 40.9 40 65 39.1 40.9 18 40 39.1 39.1Z" />
          <circle cx="40" cy="40" r="2.2" fill="#f5f9ff" />
          <circle cx="40" cy="40" r="0.9" fill="#fff" />
        </svg>
        <span className="unity-star-label">{item.title}</span>
      </button>)}
    </div>
    <section id="unity-star-card" className="unity-star-card" hidden={!topic}
      role="region" aria-labelledby="unity-star-title" onWheel={event => event.stopPropagation()}>
      <button type="button" className="unity-star-close" aria-label="Close legacy information" onClick={close}>×</button>
      <p className="unity-star-eyebrow">BEFORE UNITY / LEGACY ENVIRONMENT</p>
      <h2 id="unity-star-title" ref={heading} tabIndex={-1}>{topic?.title}</h2>
      <p>{topic?.description}</p>
      <p className="unity-star-footnote">One part of the case for a connected platform.</p>
    </section>
  </div>;
}
