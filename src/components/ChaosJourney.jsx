import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CHAOS_HOTSPOTS } from '../content/chaosHotspots.js';
import { SCENE_REGISTRY } from '../scenes/sceneRegistry.js';
import { EditorialCTA, EditorialText } from './EditorialElements.jsx';
import SceneLineStudy from './SceneLineStudy.jsx';
import './ChaosJourney.css';
import './ChaosGalaxyCinema.css';
import { createChaosGalaxyCinema, GALAXY_CINEMA } from '../webgl/chaos/chaosGalaxyCinema.js';

const stops = CHAOS_HOTSPOTS;
const foundation = SCENE_REGISTRY.findIndex(scene => scene.id === 'foundation');
const showMarkers = new URLSearchParams(window.location.search).get('chaosStars') !== 'off';
const number = n => String(n).padStart(2, '0');
const point = ({ x, y }) => ({ '--point-x': x + '%', '--point-v': y / 100 });

const LENS_CANVASES = '.story-world .unity-webgl-scene > canvas, .story-world .chaos-supernova-layer';
const CLEARANCE_MS = 210;
const ARRIVE_MS = 670;
const EASE_OUT = 'cubic-bezier(.32,.04,.54,1)';
const EASE_IN = 'cubic-bezier(.18,.67,.2,1)';

const clearLens = ({ layer, animation }) => {
  animation?.cancel();
  for (const name of ['scale', 'origin', 'shift']) layer.style.removeProperty('--chaos-lens-' + name);
};

function holdChaosLens(shell, root, topic, records, motion, switchStop) {
  const previous = records.current;
  records.current = [];
  if (!motion || (!topic && !previous.length)) {
    previous.forEach(clearLens);
    return;
  }

  // Use compositor transforms on the two existing bitmaps. The world, card,
  // bitmap dimensions, WebGL camera and render loop are left untouched.
  const zoom = topic ? (topic.marker === 'Galaxy' ? 1.36 : 1.22) : 1;
  const origin = topic ? `${topic.x}% min(${topic.y}%, ${topic.y}vh)` : '50% 50%';
  const markers = [...(root?.querySelectorAll('.chaos-marker') ?? [])];
  const layers = [...shell.querySelectorAll(LENS_CANVASES), ...markers];
  const rest = zoom === 1;
  const duration = rest ? 340 : ARRIVE_MS + (switchStop ? CLEARANCE_MS : 0);
  const startTime = document.timeline.currentTime;
  const from = new Map(previous.map(({ layer }) => {
    const css = getComputedStyle(layer);
    return [layer, { scale: css.scale, transformOrigin: css.transformOrigin, translate: css.translate }];
  }));
  previous.forEach(clearLens);

  // Project individual hit targets instead of magnifying a transparent
  // full-viewport overlay. Keep inactive stars reachable near the edges.
  for (const layer of layers) {
    const markerIndex = markers.indexOf(layer);
    const old = from.get(layer);
    let start, mid, end;
    if (markerIndex >= 0) {
      const mark = stops[markerIndex];
      const offset = (value, target, unit) =>
        `calc(clamp(27px, ${target + (value - target) * zoom}${unit}, 100${unit} - 27px) - ${value}${unit})`;
      const shift = !topic || mark === topic ? 'none'
        : `${offset(mark.x, topic.x, 'vw')} ${offset(mark.y, topic.y, 'vh')}`;
      start = { translate: old?.translate ?? 'none' };
      mid = { translate: 'none' };
      end = { translate: shift };
      if (shift !== 'none') layer.style.setProperty('--chaos-lens-shift', shift);
    } else {
      start = { scale: old?.scale ?? 'none', transformOrigin: old?.transformOrigin ?? origin };
      mid = { scale: 'none', transformOrigin: start.transformOrigin };
      end = { scale: rest ? 'none' : String(zoom), transformOrigin: origin };
      if (!rest) {
        layer.style.setProperty('--chaos-lens-scale', end.scale);
        layer.style.setProperty('--chaos-lens-origin', origin);
      }
    }
    const frames = [{ ...start, easing: switchStop || rest ? EASE_OUT : EASE_IN }];
    if (switchStop) {
      // Swap the pivot only at unit scale, where both origins look identical.
      const neutral = CLEARANCE_MS / duration;
      frames.push({ ...mid, offset: neutral }, {
        ...mid, ...(markerIndex < 0 && { transformOrigin: origin }),
        offset: neutral, easing: EASE_IN,
      });
    }
    frames.push(end);
    const animation = layer.animate?.(frames, duration);
    if (animation && startTime !== null) animation.startTime = startTime;
    records.current.push({ layer, animation });
  }
}

export default function ChaosJourney({ intro, onNavigate, shellRef }) {
  const [index, setIndex] = useState(null);
  const active = index !== null;
  const topic = active ? stops[index] : null;
  const last = index === stops.length - 1;
  const root = useRef(null);
  const overview = useRef(null);
  const heading = useRef(null);
  const flights = useRef([]);
  const previousTopic = useRef(null);
  const restoreOverview = useRef(false);
  const stage = useRef(null);
  const cinema = useRef(null);
  const pendingExit = useRef(null);
  const pendingDeparture = useRef(null);
  const [departing, setDeparting] = useState(false);

  const select = (next, proceed = false) => {
    if (next === index && !proceed) return;
    clearTimeout(pendingExit.current);
    clearTimeout(pendingDeparture.current);
    if (last && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const card = root.current?.querySelector('#chaos-journey-card');
      if (card) {
        card.style.setProperty('--galaxy-card-opacity', getComputedStyle(card).opacity);
        card.style.setProperty('--galaxy-card-leave', `${GALAXY_CINEMA.cardLeave}ms`);
      }
      setDeparting(true);
      pendingDeparture.current = setTimeout(() => setDeparting(false), GALAXY_CINEMA.cardLeave);
      if (proceed) pendingExit.current = setTimeout(() => onNavigate(foundation), GALAXY_CINEMA.leave);
    } else {
      setDeparting(false);
      if (proceed) { onNavigate(foundation); return; }
    }
    setIndex(next);
  };

  const exit = () => {
    restoreOverview.current = true;
    select(null);
  };

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const switchStop = Boolean(topic && previousTopic.current);
    const galaxy = topic?.marker === 'Galaxy';
    const fromGalaxy = previousTopic.current?.marker === 'Galaxy';
    previousTopic.current = topic;
    if (topic) shell.dataset.chaosFocus = topic.id;
    const card = root.current?.querySelector('#chaos-journey-card');
    const delay = switchStop && !preference.matches ? CLEARANCE_MS : 0;
    if (galaxy) {
      cinema.current ??= createChaosGalaxyCinema(stage.current, shell.querySelector('.chaos-supernova-layer'), root.current?.querySelector('.chaos-marker--galaxy'));
      cinema.current.transition(true, preference.matches, delay);
      card?.style.setProperty('--chaos-arrival', `${preference.matches ? GALAXY_CINEMA.reduced : GALAXY_CINEMA.card + delay}ms`);
    } else {
      if (fromGalaxy) cinema.current?.transition(false, preference.matches);
      if (delay) card?.style.setProperty('--chaos-arrival', `${delay}ms`);
    }
    holdChaosLens(shell, root.current, topic, flights, !preference.matches, switchStop);
    const syncPreference = () => {
      holdChaosLens(shell, root.current, topic, flights, !preference.matches, false);
      if (galaxy) cinema.current?.transition(true, preference.matches);
    };
    preference.addEventListener('change', syncPreference);
    return () => {
      delete shell.dataset.chaosFocus;
      preference.removeEventListener('change', syncPreference);
    };
  }, [shellRef, topic]);

  useLayoutEffect(() => () => {
    flights.current.forEach(clearLens);
    flights.current = [];
    previousTopic.current = null;
    cinema.current?.destroy();
    cinema.current = null;
    clearTimeout(pendingDeparture.current);
    clearTimeout(pendingExit.current);
  }, []);

  useLayoutEffect(() => {
    if (topic) heading.current?.focus({ preventScroll: true });
    else if (restoreOverview.current) {
      restoreOverview.current = false;
      overview.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, [topic]);

  useLayoutEffect(() => {
    const node = root.current;
    const shell = shellRef.current;
    return () => {
      if (!node?.contains(document.activeElement)) return;
      // Chapter changes remove the overlay immediately. Restore focus only if
      // the removed control still owned it (never steal it from the nav).
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        const link = document.querySelector('.navigation-chapter[aria-current="page"]');
        const destination = link?.getClientRects().length ? link : shell;
        if (destination && !destination.hasAttribute('tabindex') && destination === shell) {
          destination.setAttribute('tabindex', '-1');
          destination.addEventListener('blur', () => destination.removeAttribute('tabindex'), { once: true });
        }
        destination?.focus({ preventScroll: true });
      });
    };
  }, [shellRef]);

  useEffect(() => {
    if (!active) return;
    const keydown = event => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      if (!root.current?.contains(event.target) && event.target !== document.body) return;
      event.preventDefault();
      exit();
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  return <div ref={root} className="chaos-journey-root" data-no-particle-burst>
    <section ref={overview} hidden={active} className={`chapter-presentation chapter-editorial editorial-${intro.placement}`}
      aria-label="Chaos introduction" data-chapter-intro="chaos">
      <EditorialText {...intro}>
        {!active && <EditorialCTA onClick={() => select(0)}>Explore the Chaos</EditorialCTA>}
      </EditorialText>
    </section>

    <div className="chapter-presentation chaos-journey" data-chaos-journey={active ? 'active' : 'overview'}
      style={{ '--galaxy-x': GALAXY_CINEMA.x + '%', '--galaxy-y': GALAXY_CINEMA.y + 'vh' }}>
      <div ref={stage} className="galaxy-cinema" hidden aria-hidden="true">
        <div className="galaxy-cinema__aperture">
          <div className="galaxy-cinema__approach">
            <div className="galaxy-cinema__inclination"><div className="galaxy-cinema__rotor"/></div>
          </div>
        </div>
        <div className="galaxy-cinema__frame"/>
        <div className="galaxy-cinema__scan galaxy-cinema__scan--across"/>
        <div className="galaxy-cinema__scan galaxy-cinema__scan--down"/>
      </div>
      {showMarkers && <div className="chaos-journey__sky" role="group" aria-label="Chaos information points">
        {stops.map((stop, i) => <button type="button" key={stop.id} data-chaos-stop={stop.id}
          className={`chaos-marker chaos-marker--${stop.marker.toLowerCase()}`}
          style={{ ...point(stop), '--phase': `${-i * 1.37}s`, '--period': `${5.8 + i * .73}s` }}
          aria-label={`${number(i + 1)}. ${stop.title} (${stop.marker.toLowerCase()})`}
          aria-current={index === i ? 'step' : undefined}
          aria-controls={active ? 'chaos-journey-card' : undefined}
          onClick={() => select(i)}>
          <span className="chaos-marker__halo" aria-hidden="true"/>
          {stop.marker === 'Star' && <span className="chaos-marker__drift" aria-hidden="true">
            <svg viewBox="0 0 120 120" className="chaos-marker__spark" focusable="false">
              <defs>
                <radialGradient id={`chaos-corona-${stop.id}`}>
                  <stop stopColor="#fff8df" stopOpacity=".92"/>
                  <stop offset=".12" stopColor="#ffe5a0" stopOpacity=".75"/>
                  <stop offset=".30" stopColor="#ffac47" stopOpacity=".37"/>
                  <stop offset=".60" stopColor="#ed7430" stopOpacity=".12"/>
                  <stop offset="1" stopColor="#dc501e" stopOpacity="0"/>
                </radialGradient>
                <radialGradient id={`chaos-core-${stop.id}`}>
                  <stop stopColor="#fff"/>
                  <stop offset=".39" stopColor="#fffbea" stopOpacity=".99"/>
                  <stop offset=".70" stopColor="#ffe1a4" stopOpacity=".67"/>
                  <stop offset="1" stopColor="#ffbd66" stopOpacity="0"/>
                </radialGradient>
                <radialGradient id={`chaos-rays-${stop.id}`}>
                  <stop stopColor="#fffcdd"/>
                  <stop offset=".27" stopColor="#ffda94" stopOpacity=".8"/>
                  <stop offset=".68" stopColor="#ffa244" stopOpacity=".29"/>
                  <stop offset="1" stopColor="#f17a30" stopOpacity="0"/>
                </radialGradient>
              </defs>
              <g className="chaos-star__flare">
                <circle cx="60" cy="60" r="42" fill={`url(#chaos-corona-${stop.id})`}/>
                <path d="M60 5 C60.5 42 61 52 65 55 C69 58 86 59.4 118 60 C86 60.6 70 62 65 65 C61 68 60.5 78 60 115 C59.5 79 58.7 68 55 65 C51 62 34 60.6 2 60 C34 59.4 51 58 55 55 C58.7 52 59.5 41 60 5Z" fill={`url(#chaos-rays-${stop.id})`}/>
                <path d="M38 40 58 56 77 40 64 58 86 66 64 63 77 82 60 64 43 79 56 62 35 57 56 58Z" fill={`url(#chaos-rays-${stop.id})`} opacity=".66"/>
                <circle cx="60" cy="60" r="13" fill={`url(#chaos-core-${stop.id})`}/>
              </g>
              <g className="chaos-star__idle">
                <circle cx="60" cy="60" r="29" fill="currentColor" opacity=".10"/>
                <circle cx="60" cy="60" r="16" fill="currentColor" opacity=".28"/>
                <circle cx="60" cy="60" r="7" fill="#fff8ef"/>
              </g>
            </svg>
          </span>}
          <span className="chaos-marker__tip" aria-hidden="true">{number(i + 1)} / {stop.title}</span>
        </button>)}
      </div>}

      {[...(departing && !last ? [stops.at(-1)] : []), ...(topic ? [topic] : [])].map(item => {
        const outgoing = item !== topic;
        const galaxy = item.marker === 'Galaxy';
        const itemIndex = outgoing ? stops.length - 1 : index;
        const anchor = galaxy ? GALAXY_CINEMA : item;
        return <section key={item.id} id={outgoing ? undefined : 'chaos-journey-card'}
        className={`chaos-journey-card ${anchor.x < 50 ? 'chaos-journey-card--right' : 'chaos-journey-card--left'}${galaxy ? ' chaos-journey-card--galaxy' : ''}${outgoing ? ' chaos-journey-card--departing' : ''}`}
        data-chaos-card style={point(anchor)} aria-labelledby={outgoing ? undefined : 'chaos-journey-title'}
        aria-hidden={outgoing || undefined} inert={outgoing}>
        <header className="chaos-journey-card__header">
          <div className="chaos-journey-card__eyebrow">
            <p className="chaos-journey-card__series">{intro.title}</p>
            <p className="chaos-journey-card__stop">{item.marker} {number(itemIndex + 1)}</p>
          </div>
          <button type="button" className="chaos-journey-button chaos-journey-exit"
            aria-label="Exit Chaos journey" onClick={exit}>×</button>
        </header>
        <div className="chaos-journey-card__copy" data-chaos-scroll role="region" aria-label="Stop details" tabIndex={0}>
          <h2 ref={outgoing ? undefined : heading} id={outgoing ? undefined : "chaos-journey-title"} aria-describedby={outgoing ? undefined : "chaos-journey-progress"} tabIndex={-1}>{item.title}</h2>
          <p>{item.description}</p>
          <div className="chaos-journey-card__study" aria-hidden="true">
            <SceneLineStudy study={item.id}/>
          </div>
        </div>
        <footer className="chaos-journey-card__footer">
          <div id={outgoing ? undefined : "chaos-journey-progress"} className="chaos-journey-progress" role="group" aria-label={`Stop ${itemIndex + 1} of ${stops.length}`}>
            <span>{number(itemIndex + 1)} / {number(stops.length)}</span>
            <span className="chaos-journey-progress__rail" aria-hidden="true">
              {stops.map((stop, i) => <i key={stop.id} data-state={i === itemIndex ? 'current' : i < itemIndex ? 'past' : 'ahead'}/>)}
            </span>
          </div>
          <div className="chaos-journey-card__actions">
            <button className="chaos-journey-button" type="button" disabled={itemIndex === 0}
              onClick={() => select(Math.max(0, itemIndex - 1))}><span aria-hidden="true">←</span> Back</button>
            <button className="chaos-journey-button chaos-journey-button--primary" type="button"
              onClick={() => galaxy ? select(null, true) : select(itemIndex + 1)}>
              {galaxy ? 'Continue to Foundation' : 'Next'} <span aria-hidden="true">→</span>
            </button>
          </div>
        </footer>
      </section>; })}
    </div>
  </div>;
}
