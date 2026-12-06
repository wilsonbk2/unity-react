
'use strict';

/*
 * XMB sparkle settings.
 *
 * Original upstream parameters preserved.
 * Phase 2 addition: followWaveTransform.
 */

window.PARTICLE_SETTINGS = {
  count: 2000,
  opacity: 0.75,
  sizeBase: 2.6,
  sizeVar: 1.5,
  flowSpeed: 0.18,

  // 0 = original independent screen-space position
  // 1 = follow the XMB wave's XYZ transformation
  followWaveTransform: 1.0,
};

window.PARTICLE_SETTINGS_META = {
  count: {
    min: 10, max: 4000, step: 1, decimals: 0,
  },
  opacity: {
    min: 0, max: 1, step: 0.01,
  },
  sizeBase: {
    min: 1, max: 40, step: 0.1,
  },
  sizeVar: {
    min: 0, max: 50, step: 0.1,
  },
  flowSpeed: {
    min: 0, max: 3, step: 0.01,
  },

  followWaveTransform: {
    min: 0,
    max: 10,
    step: 0.01,
  },
};
