// Starlight Salvage — configuration.
// Every number the game runs on lives here, so the rules can be tuned in one place.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 3200, height: 2400 };

// Ship physics: Newtonian thrust with drift you can see.
export const SHIP = {
  radius: 16,
  thrustAccel: 150, // units per second squared while the main engine burns
  rotateSpeed: 2.7, // radians per second
  brakeDamp: 0.55, // velocity kept per second while braking (retro burn)
  maxSpeed: 360,
  fuelBurn: 1.8, // fuel per second of thrust
  fuelMax: 120,
  hullMax: 100,
  surveySeconds: 2.5, // hold F this long beside a site to finish its survey
  dockRange: 30, // extra reach beyond a site's radius for docking
  dockMaxSpeed: 60, // must be slower than this to dock
};

// Scan: a ping that answers what is nearby.
export const SCAN = { radius: 720, cooldownSeconds: 4, ringSeconds: 1.4 };

// Asteroid field: count, sizes and drift speeds.
export const ASTEROIDS = { count: 26, minRadius: 18, maxRadius: 46, maxSpeed: 26 };

// Collision: damage scales with impact speed, then a short grace period.
export const COLLISION = { damagePerSpeed: 0.055, graceSeconds: 0.9, bounce: 0.55 };

// The five places worth reaching. The first four are surveyed; the fifth is home.
export const SITES = [
  {
    id: 'thessa', name: 'Thessa', kind: 'moon', x: 620, y: 520, radius: 92,
    color: '#bfe3f2', dark: '#5d8ba3', resource: 'he3', resourceName: 'Helium-3',
    amount: 40, credits: 90, ring: false,
    blurb: 'Cryo vents crack the ice — Helium-3 rich.',
  },
  {
    id: 'kargath', name: 'Kargath', kind: 'planet', x: 2620, y: 620, radius: 112,
    color: '#f2a35e', dark: '#8a4a22', resource: 'ti', resourceName: 'Titanium',
    amount: 40, credits: 90, ring: true,
    blurb: 'Volcanic plains, titanium veins glowing in the dark.',
  },
  {
    id: 'spire', name: 'Hollow Spire', kind: 'station', x: 1620, y: 1180, radius: 72,
    color: '#8fe3d0', dark: '#3d7a6d', resource: 'xeno', resourceName: 'Xenocrystals',
    amount: 30, credits: 120, ring: false,
    blurb: 'A derelict station, its crystal vaults still humming.',
  },
  {
    id: 'mirelle', name: 'Mirelle', kind: 'planet', x: 720, y: 1920, radius: 102,
    color: '#6fb7f2', dark: '#2c5f8a', resource: 'bio', resourceName: 'Bio-samples',
    amount: 30, credits: 100, ring: false,
    blurb: 'A living ocean under thin ice — sample the shallows.',
  },
  {
    id: 'gate', name: 'Ember Gate', kind: 'beacon', x: 2620, y: 1960, radius: 62,
    color: '#f2d06b', dark: '#8a6d1f', resource: null, resourceName: null,
    amount: 0, credits: 0, ring: true,
    blurb: 'Home beacon. Refuel, repair, and bring the survey home.',
  },
];

export const CARGO_NAMES = { he3: 'He-3', ti: 'Titanium', xeno: 'Xenocrystals', bio: 'Bio-samples' };

// Colours for the interface.
export const COLORS = {
  panel: 'rgba(8, 18, 30, 0.82)',
  panelEdge: 'rgba(140, 200, 235, 0.35)',
  text: '#d9eefb',
  dim: '#8fb4c9',
  accent: '#ffd76b',
  good: '#7be3a8',
  warn: '#ffb454',
  bad: '#ff6b6b',
  waypoint: '#7be3ff',
};

// Mission clock starts when the ship launches.
export const OBJECTIVE_TEXT = 'Survey all four sites, then return to Ember Gate.';
