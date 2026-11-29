// Skybridge Sandbox — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many times constraints are relaxed per step: more passes = stiffer bridges. */
export const CONSTRAINT_PASSES = 6;

/** Gravity in px/s^2 for each gravity mode. */
export const GRAVITY = {
  normal: 980,
  low: 380,
  zero: 0,
  flip: -620,
};

/** Wind: horizontal acceleration at full slider, px/s^2. */
export const WIND_MAX = 420;

export const MATERIAL = {
  wood: {
    label: 'Wood beam',
    color: '#b07a3e',
    colorDark: '#8a5c28',
    colorLight: '#d9a05f',
    /** Strain past this snaps the beam. Steel never snaps from strain alone. */
    breakStrain: 0.09,
    /** Cost in the bridge challenge's beam budget. */
    cost: 1,
    width: 7,
  },
  steel: {
    label: 'Steel beam',
    color: '#7d8ea3',
    colorDark: '#54657a',
    colorLight: '#a9bdd2',
    breakStrain: 0.22,
    cost: 3,
    width: 6,
  },
  rope: {
    label: 'Rope',
    color: '#d8c690',
    colorDark: '#a89468',
    colorLight: '#efe0b0',
    breakStrain: 0.16,
    cost: 1,
    width: 3,
  },
};

export const BALL = {
  radius: 15,
  restitution: 0.42,
  color: '#e4572e',
  colorDark: '#a83418',
  colorLight: '#ff8a5c',
};

export const BOX = {
  size: 44,
  color: '#e8b64c',
  colorDark: '#b8892f',
  colorLight: '#ffd97a',
};

export const BOMB = {
  radius: 130,
  impulse: 980,
  color: '#2b2f38',
};

/** The canyon the bridge challenge must span, and the cliffs around it. */
export const CANYON = { left: 380, right: 900, groundY: 560 };
export const FLAG = { x: 1064, y: 560 };
export const STAR = { x: 640, y: 118 };

/** How long a tower must touch the star, and how many castle boxes must fall. */
export const CHALLENGE = {
  bridgeBudget: 26,
  towerHoldSeconds: 5,
  knockdownBombs: 3,
  knockdownFraction: 0.7,
};

export const PALETTE = {
  backdrop: '#0e1420',
  skyTop: '#274b7a',
  skyMid: '#7fb2d9',
  skyLow: '#f7d9a0',
  hillFar: '#5d7a52',
  hillNear: '#47663f',
  cliff: '#6b5a44',
  cliffTop: '#7fae62',
  cliffDark: '#4e4130',
  water: '#2f6f8f',
  waterLight: '#7fc4d9',
  cloud: '#ffffff',
  panel: '#1a2233',
  panelEdge: '#33415e',
  text: '#f2f5fa',
  muted: '#9aa7bd',
  accent: '#ffc53d',
  accentDark: '#e09e12',
  danger: '#e5534b',
  good: '#58c472',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best stars are kept between visits (this browser only). */
export const BEST_KEY = 'skybridge.best';
