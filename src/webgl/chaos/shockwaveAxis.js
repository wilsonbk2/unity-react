import { SUPERNOVA, shellClipRadius, worldCenter } from './supernovaGeometry.js';

// One axis for the paired particle tails and authentic XMB sheet. Ten degrees
// counterclockwise from the approved 6.19 diagonal, in screen space.
const previous = Math.atan2(SUPERNOVA.axisY * Math.sin(0.37), SUPERNOVA.axisX * Math.cos(0.37));
export const SHOCK_ANGLE = previous + Math.PI / 18;
export const SHOCK_X = Math.cos(SHOCK_ANGLE);
export const SHOCK_Y = Math.sin(SHOCK_ANGLE);
export const SHOCK_ANCHOR = -Math.atan2(SHOCK_Y / SUPERNOVA.axisY, SHOCK_X / SUPERNOVA.axisX);
export function shockwaveFrame(aspect) {
  return { center: worldCenter(aspect), radius: shellClipRadius(aspect), x: SHOCK_X, y: SHOCK_Y };
}
