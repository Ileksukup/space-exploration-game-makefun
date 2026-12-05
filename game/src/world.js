// Starlight Salvage — the world: ship, belt, sites, resources and the mission log.
// Pure logic, no DOM and no canvas here, so the rules can be stepped headless.
import { ASTEROIDS, CARGO_NAMES, COLLISION, SCAN, SHIP, SITES, WORLD } from './config.js';
import { angle, mulberry32, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

export const EVENT_SCAN = 'scan';
export const EVENT_DOCK = 'dock';
export const EVENT_PICKUP = 'pickup';
export const EVENT_HIT = 'hit';
export const EVENT_ALARM = 'alarm';
export const EVENT_VICTORY = 'victory';
export const EVENT_OVER = 'over';

/** Mission clock as T+MM:SS. */
export function clockText(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `T+${mm}:${ss}`;
}

/** A fresh world for one run. The seed fixes the asteroid belt. */
export function createWorld(seed) {
  const random = mulberry32(seed);
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    let x = 0;
    let y = 0;
    let clear = false;
    while (!clear) {
      x = range(random, 120, WORLD.width - 120);
      y = range(random, 120, WORLD.height - 120);
      clear = true;
      if (Math.hypot(x - 1600, y - 1180) < 260) clear = false; // keep the Spire's lane open
      for (const site of SITES) {
        if (Math.hypot(x - site.x, y - site.y) < site.radius + 130) clear = false;
      }
      if (Math.hypot(x - 1620, y - 1960) < 260) clear = false; // keep the launch lane open
    }
    const heading = angle(random);
    const speed = range(random, 4, ASTEROIDS.maxSpeed);
    asteroids.push({
      x, y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      radius: range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      spin: range(random, -0.4, 0.4),
      rot: angle(random),
      seed: random(),
    });
  }
  return {
    seed,
    screen: SCREEN_TITLE,
    time: 0,
    ship: { x: 1620, y: 1960, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax },
    cargo: { he3: 0, ti: 0, xeno: 0, bio: 0 },
    credits: 0,
    sites: SITES.map((s) => ({ ...s, charted: false, surveyed: false })),
    asteroids,
    log: [],
    scan: { cooldown: 0, ring: -1, ringX: 0, ringY: 0 },
    survey: { siteId: null, progress: 0 },
    waypoint: null,
    inspectedSiteId: null,
    grace: 0,
    shake: 0,
    thrusting: false,
    overReason: '',
    alarmRaised: false,
  };
}

/** Write one line to the mission log, newest last. */
export function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

/** The ship's speed right now. */
export function shipSpeed(world) {
  return Math.hypot(world.ship.vx, world.ship.vy);
}

/** Distance from the ship to a point. */
export function distanceTo(world, x, y) {
  return Math.hypot(world.ship.x - x, world.ship.y - y);
}

/** The site the ship can dock with now, or null. */
export function dockableSite(world) {
  for (const site of world.sites) {
    if (distanceTo(world, site.x, site.y) < site.radius + SHIP.dockRange) return site;
  }
  return null;
}

/** The site at a world point (for mouse clicks), or null. */
export function siteAt(world, x, y, slack) {
  for (const site of world.sites) {
    if (Math.hypot(x - site.x, y - site.y) < site.radius + (slack || 0)) return site;
  }
  return null;
}

/** Begin the run from the title screen. */
export function launch(world) {
  world.screen = SCREEN_PLAY;
  addLog(world, 'Kestrel away from Ember Gate. Survey the four sites, then come home.');
}

/** Pause or resume the run. */
export function togglePause(world) {
  if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
  else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
}

/** Fire the scan ping if it is ready. */
export function fireScan(world) {
  if (world.screen !== SCREEN_PLAY || world.scan.cooldown > 0) return false;
  world.scan.cooldown = SCAN.cooldownSeconds;
  world.scan.ring = 0;
  world.scan.ringX = world.ship.x;
  world.scan.ringY = world.ship.y;
  let found = 0;
  for (const site of world.sites) {
    if (!site.charted && distanceTo(world, site.x, site.y) < SCAN.radius) {
      site.charted = true;
      found += 1;
    }
  }
  addLog(world, found > 0
    ? `Scan: ${found} site${found > 1 ? 's' : ''} charted within ${SCAN.radius} units.`
    : 'Scan: nothing new in range. Fly closer to the dark.');
  return true;
}

/** Finish a survey at a site: take its resource, pay its credits, write the log. */
function completeSurvey(world, site) {
  site.surveyed = true;
  site.charted = true; // a surveyed site is charted by definition
  if (site.resource) {
    world.cargo[site.resource] += site.amount;
    world.credits += site.credits;
    addLog(world, `Survey complete: ${site.name} — +${site.amount} ${CARGO_NAMES[site.resource]}, +${site.credits} cr.`);
  } else {
    world.ship.fuel = SHIP.fuelMax;
    world.ship.hull = Math.min(SHIP.hullMax, world.ship.hull + 25);
    addLog(world, 'Docked at Ember Gate — tanks full, hull patched.');
  }
}

/** One fixed step of the simulation. `input` is { thrust, rotate, brake, scan, survey }. */
export function step(world, dt, input) {
  const events = [];
  if (world.screen !== SCREEN_PLAY) return events;
  world.time += dt;
  const ship = world.ship;

  // Steering: rotate, then burn the main engine, or retro-brake.
  ship.angle += input.rotate * SHIP.rotateSpeed * dt;
  world.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    world.thrusting = true;
  }
  if (input.brake) {
    const keep = Math.pow(SHIP.brakeDamp, dt);
    ship.vx *= keep;
    ship.vy *= keep;
  }
  const speed = shipSpeed(world);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // The belt drifts.
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < -60) rock.x = WORLD.width + 60;
    if (rock.x > WORLD.width + 60) rock.x = -60;
    if (rock.y < -60) rock.y = WORLD.height + 60;
    if (rock.y > WORLD.height + 60) rock.y = -60;
  }

  // Scan ring expands and cools down.
  if (world.scan.cooldown > 0) world.scan.cooldown -= dt;
  if (world.scan.ring >= 0) {
    world.scan.ring += dt;
    if (world.scan.ring > SCAN.ringSeconds) world.scan.ring = -1;
  }
  if (input.scan) {
    if (fireScan(world)) events.push(EVENT_SCAN);
  }

  // Docking: hold F beside a site, slow, to survey it. A surveyed site gives
  // its reward once; the gate can always be docked again to refuel and repair.
  const site = dockableSite(world);
  const alreadySurveyed = site && site.resource !== null && site.surveyed;
  if (site && !alreadySurveyed && input.survey && shipSpeed(world) < SHIP.dockMaxSpeed) {
    if (world.survey.siteId !== site.id) {
      world.survey = { siteId: site.id, progress: 0 };
      events.push(EVENT_DOCK);
      addLog(world, `Docked at ${site.name} — survey running, hold steady.`);
    }
    world.survey.progress += dt;
    if (world.survey.progress >= SHIP.surveySeconds) {
      const wasGate = site.resource === null;
      completeSurvey(world, site);
      events.push(EVENT_PICKUP);
      world.survey = { siteId: null, progress: 0 };
      if (wasGate && world.sites.filter((s) => s.surveyed && s.resource).length >= 4) {
        world.screen = SCREEN_VICTORY;
        events.push(EVENT_VICTORY);
        addLog(world, `Mission complete — all four sites surveyed, Kestrel home at Ember Gate.`);
      }
    }
  } else if (world.survey.siteId !== null) {
    world.survey = { siteId: null, progress: 0 };
  }

  // Asteroid impacts.
  if (world.grace > 0) world.grace -= dt;
  if (world.grace <= 0) {
    for (const rock of world.asteroids) {
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < rock.radius + SHIP.radius) {
        const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
        const damage = Math.max(4, Math.round(impact * COLLISION.damagePerSpeed));
        ship.hull = Math.max(0, ship.hull - damage);
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * Math.abs(impact) * COLLISION.bounce + rock.vx;
        ship.vy = ny * Math.abs(impact) * COLLISION.bounce + rock.vy;
        world.grace = COLLISION.graceSeconds;
        world.shake = 1;
        events.push(EVENT_HIT);
        addLog(world, `Hull impact — asteroid strike, -${damage} hull.`);
        if (ship.hull <= 0) {
          world.screen = SCREEN_OVER;
          world.overReason = 'wrecked';
          events.push(EVENT_OVER);
          addLog(world, 'Kestrel lost — hull breached in the belt.');
        }
        break;
      }
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.6);

  // Low-hull warning, once per run.
  if (ship.hull <= 25 && ship.hull > 0 && !world.alarmRaised) {
    world.alarmRaised = true;
    events.push(EVENT_ALARM);
    addLog(world, 'Warning — hull below 25%. Get to Ember Gate for repairs.');
  }

  // Out of fuel and adrift, far from home.
  if (ship.fuel <= 0 && shipSpeed(world) < 5 && world.screen === SCREEN_PLAY) {
    const gate = world.sites.find((s) => s.id === 'gate');
    if (distanceTo(world, gate.x, gate.y) > gate.radius + SHIP.dockRange) {
      world.screen = SCREEN_OVER;
      world.overReason = 'stranded';
      events.push(EVENT_OVER);
      addLog(world, 'Out of fuel and adrift — the belt keeps the Kestrel.');
    }
  }
  return events;
}

/** How many survey sites are done. */
export function surveyedCount(world) {
  return world.sites.filter((s) => s.surveyed && s.resource).length;
}

/** Total cargo carried, in units. */
export function cargoTotal(world) {
  return world.cargo.he3 + world.cargo.ti + world.cargo.xeno + world.cargo.bio;
}
