// Starlight Salvage — the screenshot scenes behind ?shot=cover|scan|dock|victory.
// Each one plays the real rules forward from a fresh world, steered by a simple
// autopilot, so the frame is what a real game looks like and the same seed
// always gives the same frame. No scripted poses: the ship flies, scans and
// docks under the same physics the player uses.
import { SHIP } from './config.js';
import { dockableSite, fireScan, launch, shipSpeed, step } from './world.js';

const STEP = 1 / 30;

/**
 * Steer toward a point with a velocity-matching controller: pick the velocity
 * that closes the distance, accelerate toward it, brake when far too fast.
 * Rocks in the way push the wanted velocity sideways, so the ship threads
 * the belt instead of ramming it.
 */
function pilot(world, targetX, targetY) {
  const ship = world.ship;
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const dist = Math.hypot(dx, dy);
  const wantSpeed = dist > 300 ? 250 : Math.max(0, dist * 0.45);
  let wvx = (dx / (dist || 1)) * wantSpeed;
  let wvy = (dy / (dist || 1)) * wantSpeed;
  for (const rock of world.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rDist = Math.hypot(rx, ry);
    if (rDist > 320) continue;
    const ahead = (rx * -ship.vx + ry * -ship.vy) / (rDist * (shipSpeed(world) || 1));
    if (ahead < -0.3 && rDist > 140) continue; // the rock is already behind us
    const push = (1 - rDist / 320) * 300;
    wvx += (rx / (rDist || 1)) * push;
    wvy += (ry / (rDist || 1)) * push;
  }
  const wMag = Math.hypot(wvx, wvy);
  if (wMag > 250) {
    wvx *= 250 / wMag;
    wvy *= 250 / wMag;
  }
  const ax = (wvx - ship.vx) * 1.4;
  const ay = (wvy - ship.vy) * 1.4;
  const aMag = Math.hypot(ax, ay);
  if (aMag < 12) return { thrust: false, rotate: 0, brake: false, scan: false, survey: false };
  const wantAngle = Math.atan2(ay, ax);
  let diff = wantAngle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const rotate = Math.abs(diff) < 0.05 ? 0 : diff > 0 ? 1 : -1;
  const speed = shipSpeed(world);
  return {
    thrust: Math.abs(diff) < 0.45,
    rotate,
    brake: speed > wantSpeed + 60,
    scan: false,
    survey: false,
  };
}

/** Steer to a site; once docked and slow, hold the survey button. */
function dockInput(world, target) {
  const site = dockableSite(world);
  if (site && site.id === target.id) {
    if (shipSpeed(world) < SHIP.dockMaxSpeed) {
      return { thrust: false, rotate: 0, brake: true, scan: false, survey: true };
    }
    const input = pilot(world, target.x, target.y);
    input.brake = true;
    return input;
  }
  return pilot(world, target.x, target.y);
}

/** Fly to a site and finish its survey (or, at the gate, refuel and repair). Returns true when done. */
function surveySite(world, site, maxSeconds) {
  const limit = Math.floor(maxSeconds / STEP);
  const isGate = site.id === 'gate';
  let docked = false;
  for (let i = 0; i < limit; i += 1) {
    if (!isGate && site.surveyed) return true;
    if (world.screen !== 'play') return world.screen === 'victory';
    if (world.survey.siteId === site.id) docked = true;
    if (isGate && docked && world.survey.siteId === null && world.ship.fuel > SHIP.fuelMax - 1) return true;
    step(world, STEP, dockInput(world, site));
  }
  return isGate ? world.ship.fuel > SHIP.fuelMax - 1 : site.surveyed;
}

/** Fly to a point and stop nearby. Returns true when it got there. */
function flyTo(world, x, y, maxSeconds, closeEnough) {
  const limit = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    if (Math.hypot(world.ship.x - x, world.ship.y - y) < closeEnough) return true;
    step(world, STEP, pilot(world, x, y));
    if (world.screen !== 'play') return false;
  }
  return Math.hypot(world.ship.x - x, world.ship.y - y) < closeEnough;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * cover: mid-flight beside Thessa, scan done, log alive.
 * scan: the ping halfway out beside Kargath.
 * dock: just surveyed the Hollow Spire, cargo up.
 * victory: all four sites surveyed, home at Ember Gate.
 */
export function stageShot(name, world) {
  launch(world);
  if (name === 'scan') {
    const site = world.sites.find((s) => s.id === 'kargath');
    flyTo(world, site.x - 260, site.y + 80, 60, 60);
    fireScan(world);
    for (let i = 0; i < Math.floor(0.5 / STEP); i += 1) {
      step(world, STEP, { thrust: false, rotate: 0, brake: true, scan: false, survey: false });
    }
    return world.screen;
  }
  if (name === 'dock') {
    const site = world.sites.find((s) => s.id === 'spire');
    surveySite(world, site, 120);
    // Drift clear of the station so the ship shows beside it, not inside it.
    for (let i = 0; i < Math.floor(1.5 / STEP); i += 1) {
      step(world, STEP, pilot(world, site.x - 180, site.y + 110));
      if (world.screen !== 'play') break;
    }
    return world.screen;
  }
  if (name === 'victory') {
    // Thessa, Kargath, then home to refuel, then Spire and Mirelle, then home.
    const gate = world.sites.find((s) => s.id === 'gate');
    const order = ['thessa', 'kargath', 'gate', 'spire', 'mirelle', 'gate'];
    for (const id of order) {
      const site = world.sites.find((s) => s.id === id);
      if (!surveySite(world, site, 150)) return world.screen;
    }
    return world.screen;
  }
  // cover: fly to Thessa, scan on arrival so the ring is still in the frame.
  const site = world.sites.find((s) => s.id === 'thessa');
  flyTo(world, site.x - 220, site.y + 120, 60, 60);
  fireScan(world);
  for (let i = 0; i < Math.floor(0.5 / STEP); i += 1) {
    step(world, STEP, pilot(world, site.x - 220, site.y + 120));
    if (world.screen !== 'play') break;
  }
  return world.screen;
}
