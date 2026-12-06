
/*
 * gradientPresets.js
 *
 * UNITY — Reusable Scene Gradient Library
 *
 * Includes:
 * - Existing Unity gradient presets
 * - All 24 monthly Day/Night gradients from
 *   linkev/PlayStation-3-XMB
 *
 * Upstream:
 * https://github.com/linkev/PlayStation-3-XMB
 *
 * Source files:
 * ps3xmbwave/background-gradients-day.js
 * ps3xmbwave/background-gradients-night.js
 *
 * Upstream license: MIT
 *
 * IMPORTANT:
 * Scene assignments and custom overrides are
 * maintained separately in scenePresets.js.
 *
 * The upstream gradient angles and RGB color
 * endpoints are preserved without modification.
 */

/* ============================================================
   EXISTING UNITY GRADIENT PRESETS
============================================================ */

const UNITY_GRADIENT_PRESETS = {
  "xmb-classic": {
    name: "Classic XMB Blue",
    top: "#030813",
    bottom: "#17376F",
    angle: 90,
    intensity: 1,
  },

  "deep-ocean": {
    name: "Deep Ocean",
    top: "#06131D",
    bottom: "#14556B",
    angle: 90,
    intensity: 1,
  },

  "midnight": {
    name: "Midnight",
    top: "#050911",
    bottom: "#14243B",
    angle: 90,
    intensity: 1,
  },

  "violet-depth": {
    name: "Violet Depth",
    top: "#110C24",
    bottom: "#51346F",
    angle: 90,
    intensity: 1,
  },

  "steel-blue": {
    name: "Steel Blue",
    top: "#07151C",
    bottom: "#284D66",
    angle: 90,
    intensity: 1,
  },

  "teal-glow": {
    name: "Teal Glow",
    top: "#05171A",
    bottom: "#206C69",
    angle: 90,
    intensity: 1,
  },

  "warm-horizon": {
    name: "Warm Horizon",
    top: "#160D1E",
    bottom: "#704057",
    angle: 90,
    intensity: 1,
  },
};

/* ============================================================
   ORIGINAL PS3 XMB MONTHLY GRADIENT DATA
============================================================ */

/*
 * Each month includes:
 *
 * angle: Original gradient direction in degrees
 * start: Original starting RGB values
 * end: Original ending RGB values
 *
 * The PS3 XMB recreation uses separate daytime
 * and nighttime gradients for all 12 months.
 *
 * Data is reproduced from the open-source
 * background-gradients-day.js and
 * background-gradients-night.js files.
 */

const XMB_MONTHLY_GRADIENTS = [
  {
    id: "january",
    name: "January",

    day: {
      angle: 90.25,
      start: [197, 197, 197],
      end: [201, 201, 201],
    },

    night: {
      angle: 89.75,
      start: [181, 181, 181],
      end: [0, 0, 0],
    },
  },

  {
    id: "february",
    name: "February",

    day: {
      angle: 67,
      start: [203, 158, 13],
      end: [219, 214, 41],
    },

    night: {
      angle: 93.75,
      start: [198, 188, 128],
      end: [0, 0, 0],
    },
  },

  {
    id: "march",
    name: "March",

    day: {
      angle: 106,
      start: [142, 190, 40],
      end: [104, 168, 22],
    },

    night: {
      angle: 90.25,
      start: [152, 170, 113],
      end: [0, 0, 0],
    },
  },

  {
    id: "april",
    name: "April",

    day: {
      angle: 136.75,
      start: [216, 182, 182],
      end: [231, 66, 117],
    },

    night: {
      angle: 90.25,
      start: [212, 174, 182],
      end: [10, 8, 8],
    },
  },

  {
    id: "may",
    name: "May",

    day: {
      angle: 1.5,
      start: [19, 108, 19],
      end: [24, 156, 24],
    },

    night: {
      angle: 116,
      start: [48, 118, 48],
      end: [11, 3, 11],
    },
  },

  {
    id: "june",
    name: "June",

    day: {
      angle: 148.75,
      start: [198, 120, 238],
      end: [103, 77, 161],
    },

    night: {
      angle: 91,
      start: [209, 163, 225],
      end: [0, 0, 0],
    },
  },

  {
    id: "july",
    name: "July",

    day: {
      angle: 26.5,
      start: [0, 167, 146],
      end: [10, 240, 239],
    },

    night: {
      angle: 109.75,
      start: [16, 129, 124],
      end: [17, 0, 0],
    },
  },

  {
    id: "august",
    name: "August",

    day: {
      angle: 62.5,
      start: [0, 0, 95],
      end: [33, 217, 255],
    },

    night: {
      angle: 69.5,
      start: [20, 159, 176],
      end: [0, 0, 31],
    },
  },

  {
    id: "september",
    name: "September",

    day: {
      angle: 148.5,
      start: [146, 44, 155],
      end: [217, 98, 236],
    },

    night: {
      angle: 51,
      start: [116, 0, 153],
      end: [12, 0, 11],
    },
  },

  {
    id: "october",
    name: "October",

    day: {
      angle: 128.5,
      start: [227, 151, 15],
      end: [224, 187, 2],
    },

    night: {
      angle: 89.75,
      start: [216, 142, 0],
      end: [0, 0, 0],
    },
  },

  {
    id: "november",
    name: "November",

    day: {
      angle: 90,
      start: [115, 68, 20],
      end: [154, 118, 47],
    },

    night: {
      angle: 90,
      start: [131, 86, 32],
      end: [18, 20, 17],
    },
  },

  {
    id: "december",
    name: "December",

    day: {
      angle: 170.5,
      start: [236, 68, 45],
      end: [214, 63, 43],
    },

    night: {
      angle: 118.25,
      start: [157, 59, 44],
      end: [0, 0, 3],
    },
  },
];

/* ============================================================
   RGB TO HEX CONVERSION
============================================================ */

/*
 * Convert original XMB RGB triples directly to
 * hex without modifying their values.
 *
 * Example:
 *
 * [20, 159, 176] -> "#149FB0"
 */

function rgbToHex(rgb) {
  return (
    "#" +
    rgb
      .map((channel) =>
        channel
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
      .toUpperCase()
  );
}

/* ============================================================
   BUILD MONTHLY PRESETS
============================================================ */

/*
 * Automatically generates two selectable presets
 * per month.
 *
 * Keys:
 *
 * ps3-january-day
 * ps3-january-night
 * ...
 * ps3-december-day
 * ps3-december-night
 *
 * Each preset uses the same structure as our
 * existing Unity gradient presets.
 */

const XMB_GRADIENT_PRESETS = Object.fromEntries(
  XMB_MONTHLY_GRADIENTS.flatMap((month) => [
    [
      `ps3-${month.id}-day`,
      {
        name: `PS3 XMB - ${month.name} (Day)`,

        top: rgbToHex(month.day.start),
        bottom: rgbToHex(month.day.end),

        angle: month.day.angle,
        intensity: 1,
      },
    ],

    [
      `ps3-${month.id}-night`,
      {
        name: `PS3 XMB - ${month.name} (Night)`,

        top: rgbToHex(month.night.start),
        bottom: rgbToHex(month.night.end),

        angle: month.night.angle,
        intensity: 1,
      },
    ],
  ])
);

/* ============================================================
   COMBINED GRADIENT LIBRARY
============================================================ */

/*
 * The existing Unity presets appear first.
 *
 * All 24 original XMB monthly gradients follow.
 *
 * BackgroundControls.jsx automatically discovers
 * these entries through Object.entries().
 *
 * Existing saved preset IDs remain unchanged.
 */

export const GRADIENT_PRESETS = {
  ...UNITY_GRADIENT_PRESETS,
  ...XMB_GRADIENT_PRESETS,
};

/* ============================================================
   DEFAULT GRADIENT
============================================================ */

export const DEFAULT_GRADIENT_ID = "midnight";

/* ============================================================
   PRESET LOOKUP
============================================================ */

export function getGradientPreset(id) {
  const preset =
    GRADIENT_PRESETS[id] ||
    GRADIENT_PRESETS[DEFAULT_GRADIENT_ID];

  return { ...preset };
}

/* ============================================================
   OPTIONAL PRESET LIST
============================================================ */

/*
 * Useful for future editor controls and imports.
 */

export function getAvailableGradientPresets() {
  return Object.entries(GRADIENT_PRESETS).map(
    ([id, preset]) => ({
      id,
      ...preset,
    })
  );
}
