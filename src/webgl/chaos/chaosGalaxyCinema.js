import { CHAOS_GALAXIES } from '../../content/chaosHotspots.js';
import { followChaosGalaxyRotation, getChaosGalaxyCloseup } from './chaosGalaxies.js';

// Primary galaxy only. Depth is relative to the unselected spiral stamp.
// 3.06 / 1.36 = 2.25× the previous held view. Keep the 2D source at 3× density.
export const GALAXY_CINEMA = Object.freeze({
  depth: 3.06,
  x: 34,
  y: 34,
  enter: 1460,
  card: 1460,
  leave: 430,
  reduced: 200,
  cardLeave: 180,
});
const INITIAL = [15, 59, 70, 19];
const INTERMEDIATE = [9, 46, 53, 11];
const OPEN = [0, 0, 0, 0];
const origin = CHAOS_GALAXIES.primary;
const originX = origin.x - GALAXY_CINEMA.x;
const originY = origin.y - GALAXY_CINEMA.y;
const approach = [
  { x: originX, y: originY, zoom: .55 },
  { x: -1.4, y: -5, zoom: .73, offset: .48 },
  { x: -.5, y: -1.8, zoom: .86, offset: .68 },
  { x: 0, y: 0, zoom: 1 },
];
const transform = ({ x, y, zoom }) => `translate(${x}vw,${y}vh) scale(${zoom})`;
const pin = ({ x, y }) => ({ left: `${GALAXY_CINEMA.x + x}%`, top: `${GALAXY_CINEMA.y + y}vh` });
const inset = bounds => `inset(${bounds.map(n => n + '%').join(' ')})`;
const border = ([top, right, bottom, left]) => ({
  top: top + '%', right: right + '%', bottom: bottom + '%', left: left + '%',
});
const EASE = 'cubic-bezier(.46,.06,.25,1)';
const APPROACH = 'cubic-bezier(.46,.08,.72,.48)';
const SETTLE = 'cubic-bezier(.18,.64,.26,1)';

const windows = [
  { bounds: INITIAL, opacity: 0, edge: 0, easing: SETTLE },
  { bounds: INITIAL, opacity: 0, edge: .73, offset: .14, easing: SETTLE },
  { bounds: INTERMEDIATE, opacity: 1, edge: .68, offset: .47, easing: 'ease-in-out' },
  { bounds: INTERMEDIATE, opacity: 1, edge: .62, offset: .55, easing: SETTLE },
  { bounds: OPEN, opacity: 1, edge: 0 },
];

export function createChaosGalaxyCinema(stage, optical, marker) {
  const aperture = stage.querySelector('.galaxy-cinema__aperture');
  const view = stage.querySelector('.galaxy-cinema__approach');
  const rotor = stage.querySelector('.galaxy-cinema__rotor');
  const frame = stage.querySelector('.galaxy-cinema__frame');
  const lines = [...stage.querySelectorAll('.galaxy-cinema__scan')];
  const atlas = getChaosGalaxyCloseup();
  if (atlas) rotor.append(atlas);
  stage.style.setProperty('--galaxy-depth', GALAXY_CINEMA.depth);
  let animations = [];
  let stopRotation;
  let version = 0;
  let reduced = false;
  let markerAnimation;
  let markerRest = pin(approach[0]);

  function cancel() {
    version++;
    animations.forEach(a => a.cancel());
    animations = [];
  }
  function play(node, frames, duration, delay, time) {
    const animation = node.animate(frames, { duration, delay, fill: 'backwards' });
    if (time !== null) animation.startTime = time;
    animations.push(animation);
    return animation;
  }
  function finishHide() {
    stage.hidden = true;
    delete stage.dataset.galaxyPhase;
    stopRotation?.();
    stopRotation = undefined;
  }
  function transition(open, lessMotion, delay = 0) {
    if (!atlas || (!open && stage.hidden)) return;
    const wasVisible = !stage.hidden;
    const opacity = wasVisible ? getComputedStyle(aperture).opacity : '0';
    const clip = wasVisible ? getComputedStyle(aperture).clipPath : inset(INITIAL);
    const pose = wasVisible ? getComputedStyle(view).transform : transform(approach[0]);
    const pinPose = markerAnimation?.playState === 'running'
      ? (({ left, top }) => ({ left, top }))(getComputedStyle(marker))
      : markerRest;
    const pinEnd = pin(approach[open ? 3 : 0]);
    const rimPose = wasVisible ? (({ opacity, top, right, bottom, left }) =>
      ({ opacity, top, right, bottom, left }))(getComputedStyle(frame)) : null;
    const scanPoses = wasVisible ? lines.map(line => {
      const { opacity, transform } = getComputedStyle(line);
      return { opacity, transform };
    }) : [];
    cancel();
    const ticket = version;
    reduced = lessMotion;
    markerRest = pinEnd;
    markerAnimation = undefined;
    stage.hidden = false;
    stage.dataset.galaxyPhase = open ? 'approach' : 'departure';
    if (!stopRotation) {
      let last = null;
      stopRotation = followChaosGalaxyRotation(optical, angle => {
        if (angle === last || (reduced && last !== null)) return;
        last = angle;
        rotor.style.rotate = `${angle}rad`;
      });
    }
    const time = document.timeline.currentTime;
    const duration = lessMotion ? GALAXY_CINEMA.reduced : open ? GALAXY_CINEMA.enter : GALAXY_CINEMA.leave;
    // Inline values describe the held destination. Finished animations do
    // not retain a clip mask, extra layers, or a running transform.
    aperture.style.opacity = open ? '1' : '0';
    aperture.style.clipPath = 'none';
    let finish;
    if (lessMotion) {
      finish = play(aperture, [{ opacity }, { opacity: open ? 1 : 0 }], duration, 0, time);
    } else if (open && !wasVisible) {
      finish = play(aperture, windows.map(({ bounds, opacity, offset, easing }) =>
        ({ clipPath: inset(bounds), opacity, offset, easing })), duration, delay, time);
      const path = approach.map((stop, i) => ({ offset: stop.offset, easing: i < 2 ? APPROACH : SETTLE }));
      play(view, approach.map((stop, i) => ({ ...path[i], transform: transform(stop) })), duration, delay, time);
      if (marker) markerAnimation = play(marker, approach.map((stop, i) => ({ ...path[i], ...pin(stop) })), duration, delay, time);
      play(frame, windows.map(({ bounds, edge, offset, easing }) =>
        ({ ...border(bounds), opacity: edge, offset, easing })), duration, delay, time);
      lines.forEach((line, i) => play(line, [
        { opacity: 0, transform: i ? 'translateX(-20vw)' : 'translateY(-15vh)' },
        { opacity: .52, offset: .25 },
        { opacity: 0, transform: i ? 'translateX(38vw)' : 'translateY(34vh)' },
      ], 680, delay + i * 85, time));
    } else {
      // Redirect an in-flight move from its actual on-screen pose.
      finish = play(aperture, [
        { opacity, clipPath: clip === 'none' ? inset(OPEN) : clip, easing: EASE },
        { opacity: open ? 1 : 0, clipPath: inset(open ? OPEN : INITIAL) },
      ], duration, 0, time);
      play(view, [
        { transform: pose, easing: EASE },
        { transform: open ? 'none' : transform({ ...approach[0], zoom: .48 }) },
      ], duration, 0, time);
      if (marker) markerAnimation = play(marker, [{ ...pinPose, easing: EASE }, pinEnd], duration, 0, time);
      if (rimPose && Number(rimPose.opacity) > 0) {
        play(frame, [{ ...rimPose, easing: EASE }, { ...border(open ? OPEN : INITIAL), opacity: 0 }], duration, 0, time);
      }
      scanPoses.forEach((scan, i) => {
        if (Number(scan.opacity) > 0) play(lines[i], [scan, { ...scan, opacity: 0 }], 180, 0, time);
      });
    }
    finish.finished.then(() => {
      if (ticket !== version) return;
      if (open) stage.dataset.galaxyPhase = 'held';
      else finishHide();
    }).catch(() => {});
  }
  return { transition, destroy() { cancel(); finishHide(); rotor.replaceChildren(); } };
}
