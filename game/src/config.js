// STARWARD — Survey of the Veridia Reach: every number that shapes the game.
// One place for the tuning so the world, the renderer and the screenshots agree.
export const WORLD = {
  /** Half the side of the square system, in world units. */
  half: 3000,
  /** The star at the centre. */
  starRadius: 170,
};

/** Canvas size the game is drawn at (the screenshots are taken at this size). */
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  /** Acceleration while the main drive burns, units / s^2. */
  accel: 150,
  /** Retro burn, units / s^2. */
  brake: 230,
  /** Top speed, units / s. */
  maxSpeed: 330,
  /** Turn rate, radians / s. */
  turnRate: 3.4,
  /** Gentle drag so a drifting ship eventually stops. */
  drag: 0.08,
  /** Fuel the drive drinks per second of burn. */
  fuelPerSecond: 2.0,
  /** Fuel the tank holds. */
  fuelMax: 100,
  /** Hull points; an asteroid hit costs HULL_HIT. */
  hullMax: 100,
};

/** What an asteroid strike costs, and how long the hull stays invulnerable after one. */
export const HAZARD = { hullHit: 12, invulnerableSeconds: 1.2 };

export const SCAN = {
  /** Extra reach beyond a body's radius in which a scan works. */
  range: 300,
  /** Seconds a scan channel takes. */
  seconds: 1.0,
};

export const DOCK = {
  /** Extra reach beyond a body's radius in which docking works. */
  range: 90,
  /** Seconds a harvest channel takes. */
  seconds: 2.0,
};

/** The gas giant's scoop: fuel per second while holding E inside its scoop ring. */
export const SCOOP = { range: 260, fuelPerSecond: 9 };

/** Wayfarer Station: selling and refuelling. */
export const STATION = {
  name: 'Wayfarer Station',
  /** Credits a full tank costs (taken after the cargo is sold). */
  refuelCost: 20,
  /** Sale price per unit of cargo. */
  price: { ore: 2, ice: 2, data: 5 },
};

/** How many discoveries finish the survey. */
export const SURVEY_GOAL = 10;

/** Score: credits kept, per discovery, and a bonus for a fast survey. */
export const SCORE = { perDiscovery: 50, winBonus: 500, fastSeconds: 1200 };

/**
 * The bodies of the Veridia Reach. `orbit` is the distance from the star, `angle` the
 * starting bearing, `period` the seconds for one full orbit, `kind` what the body is,
 * and `yield` what a harvest takes from it (a gas giant yields fuel, not cargo).
 * Names, colours and flavours are invented for this game.
 */
export const PLANETS = [
  { id: 'cinder', name: 'Cinder', orbit: 520, angle: 0.6, period: 420, radius: 34, kind: 'rocky', colour: '#c96b3a', dark: '#5e2c14', yield: { ore: 40 }, blurb: 'A scorched iron world, its canyons glittering with exposed ore.' },
  { id: 'tethys', name: 'Tethys', orbit: 860, angle: 2.4, period: 560, radius: 46, kind: 'ocean', colour: '#3a8fd0', dark: '#123a5e', yield: { ice: 50 }, blurb: 'Endless blue shallows under a thin sky; the ice shelves are pure water.' },
  { id: 'verdant', name: 'Verdant', orbit: 1220, angle: 4.1, period: 700, radius: 52, kind: 'garden', colour: '#4fae5e', dark: '#1d4a26', yield: { data: 30 }, blurb: 'Green continents and cloud seas — the first living world on the chart.' },
  { id: 'astraea', name: 'Astraea', orbit: 1450, angle: 3.0, period: 790, radius: 38, kind: 'desert', colour: '#d8c08a', dark: '#6e5a30', yield: { ore: 25 }, blurb: 'A wind-scoured desert world, its dunes hiding old riverbeds.' },
  { id: 'kargath', name: 'Kargath', orbit: 1680, angle: 5.5, period: 880, radius: 96, kind: 'gas', colour: '#d8a860', dark: '#7a5222', yield: {}, blurb: 'A banded giant. Skim its upper clouds and the scoops drink fuel.' },
  { id: 'ferrum', name: 'Ferrum', orbit: 2150, angle: 1.5, period: 1020, radius: 40, kind: 'iron', colour: '#9aa4ae', dark: '#3c444d', yield: { ore: 60 }, blurb: 'A naked iron core, stripped by some ancient collision.' },
  { id: 'glaciem', name: 'Glaciem', orbit: 2620, angle: 3.3, period: 1180, radius: 48, kind: 'ice', colour: '#bcd8e8', dark: '#4a6a80', yield: { ice: 70 }, blurb: 'A frozen world of blue-white plains, silent under a pale sun.' },
  { id: 'umbra', name: 'Umbra', orbit: 2900, angle: 5.9, period: 1350, radius: 44, kind: 'dark', colour: '#8a6fc0', dark: '#2c2145', yield: { data: 40 }, blurb: 'A twilight world that never quite turns its face to the star.' },
];

/** Fixed sites that do not orbit: the station, a derelict and an anomaly. */
export const SITES = [
  { id: 'station', name: 'Wayfarer Station', x: 640, y: -420, radius: 46, kind: 'station', blurb: 'The last lit window for a hundred light-years. Sell cargo, refuel, file the chart.' },
  { id: 'meridian', name: 'Derelict SS Meridian', x: -1900, y: 1400, radius: 40, kind: 'derelict', yield: { data: 25 }, blurb: 'A colony ship, dark for forty years. Her logs are still aboard.' },
  { id: 'shimmer', name: 'The Shimmer', x: 2400, y: -2100, radius: 60, kind: 'anomaly', yield: { data: 35 }, blurb: 'Something out here bends starlight into a slow, patient spiral.' },
];

/** The asteroid belt: a ring of drifting rocks between Ferrum and Glaciem. */
export const BELT = { inner: 2320, outer: 2480, count: 26 };

/** Key bindings, in one place so the help text and the input agree. */
export const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['Space'],
  dock: ['KeyE'],
  pause: ['KeyP'],
  restart: ['KeyR'],
  mute: ['KeyM'],
  confirm: ['Enter'],
};
