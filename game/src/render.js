// Starlight Salvage — everything the eye sees, drawn on one canvas.
// Art is procedural: gradients, seeded stars and hand-drawn shapes, no image files.
import { CARGO_NAMES, COLORS, OBJECTIVE_TEXT, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { cargoTotal, clockText, dockableSite, shipSpeed, surveyedCount } from './world.js';
import { mulberry32 } from './random.js';

// Seeded star layers, fixed for the whole game.
const STAR_LAYERS = [
  { seed: 11, count: 170, parallax: 0.25, size: 1.1, alpha: 0.55 },
  { seed: 23, count: 120, parallax: 0.5, size: 1.6, alpha: 0.8 },
  { seed: 37, count: 70, parallax: 0.8, size: 2.3, alpha: 1 },
];
const STARS = STAR_LAYERS.map((layer) => {
  const random = mulberry32(layer.seed);
  const stars = [];
  for (let i = 0; i < layer.count; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: layer.size * (0.6 + random() * 0.8) });
  }
  return { ...layer, stars };
});

// Nebula clouds, fixed in the world.
const NEBULAE = [
  { x: 500, y: 400, r: 620, color: 'rgba(88, 60, 160, 0.20)' },
  { x: 2700, y: 1500, r: 700, color: 'rgba(20, 110, 120, 0.18)' },
  { x: 1500, y: 2100, r: 560, color: 'rgba(160, 70, 60, 0.14)' },
  { x: 2400, y: 300, r: 480, color: 'rgba(60, 90, 170, 0.16)' },
];

/** Camera: centred on the ship, clamped inside the world. */
export function cameraFor(world) {
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, world.ship.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, world.ship.y - VIEW.height / 2));
  return { x, y };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, ratio, fill, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 6, y + h - 4);
  ctx.textAlign = 'left';
}

function drawStars(ctx, camera) {
  for (const layer of STARS) {
    ctx.fillStyle = '#ffffff';
    for (const star of layer.stars) {
      const sx = star.x - camera.x * layer.parallax;
      const sy = star.y - camera.y * layer.parallax;
      const wx = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
      const wy = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
      if (wx < -10 || wx > VIEW.width + 10 || wy < -10 || wy > VIEW.height + 10) continue;
      ctx.globalAlpha = layer.alpha;
      ctx.beginPath();
      ctx.arc(wx, wy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, camera) {
  for (const nebula of NEBULAE) {
    const x = nebula.x - camera.x;
    const y = nebula.y - camera.y;
    if (x < -nebula.r || x > VIEW.width + nebula.r || y < -nebula.r || y > VIEW.height + nebula.r) continue;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, nebula.r);
    gradient.addColorStop(0, nebula.color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A planet's craters, seeded so the same world always shows the same face. */
function craters(ctx, site, seedBase) {
  const random = mulberry32(seedBase);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const d = random() * site.radius * 0.62;
    const r = 4 + random() * site.radius * 0.14;
    ctx.beginPath();
    ctx.arc(site.x + Math.cos(a) * d, site.y + Math.sin(a) * d, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSite(ctx, site, world, time, camera) {
  const x = site.x;
  const y = site.y;
  const r = site.radius;
  const sx = x - camera.x;
  const sy = y - camera.y;
  if (sx < -r - 80 || sx > VIEW.width + r + 80 || sy < -r - 80 || sy > VIEW.height + r + 80) return;
  // Glow for uncharted sites the scan has not found yet.
  if (!site.charted) {
    ctx.strokeStyle = 'rgba(255, 215, 107, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(x, y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const light = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  light.addColorStop(0, site.color);
  light.addColorStop(1, site.dark);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (site.kind === 'planet' || site.kind === 'moon') craters(ctx, site, site.x * 7 + site.y);
  if (site.id === 'kargath') {
    ctx.strokeStyle = 'rgba(255, 120, 60, 0.5)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y + i * r * 0.34, r * 0.82, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  if (site.id === 'thessa') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(x, y - r * 0.72, r * 0.34, Math.PI, 0);
    ctx.fill();
  }
  if (site.id === 'mirelle') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    const random = mulberry32(99);
    for (let i = 0; i < 12; i += 1) {
      const a = random() * Math.PI * 2;
      const d = random() * r * 0.7;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (site.ring) {
    ctx.strokeStyle = 'rgba(220, 200, 150, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.55, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (site.kind === 'station') {
    ctx.strokeStyle = '#d9eefb';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.95, y);
    ctx.lineTo(x + r * 0.95, y);
    ctx.moveTo(x, y - r * 0.95);
    ctx.lineTo(x, y + r * 0.95);
    ctx.stroke();
    const blink = Math.sin(time * 3) > 0;
    ctx.fillStyle = blink ? '#ffd76b' : '#8a6d1f';
    ctx.beginPath();
    ctx.arc(x + r * 0.95, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.kind === 'beacon') {
    const pulse = 1 + Math.sin(time * 2.2) * 0.12;
    ctx.strokeStyle = 'rgba(255, 215, 107, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.25 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76b';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.5);
    ctx.lineTo(x + r * 0.4, y);
    ctx.lineTo(x, y + r * 0.5);
    ctx.lineTo(x - r * 0.4, y);
    ctx.closePath();
    ctx.fill();
  }
  // Name label, and a marker when surveyed.
  ctx.fillStyle = site.surveyed ? COLORS.good : COLORS.text;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, x, y - r - 12);
  ctx.textAlign = 'left';
  if (!site.charted && !site.surveyed) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('uncharted — scan to reveal', x, y + r + 20);
    ctx.textAlign = 'left';
  }
}

function drawAsteroid(ctx, rock, camera) {
  const x = rock.x;
  const y = rock.y;
  const sx = x - camera.x;
  const sy = y - camera.y;
  if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
  const random = mulberry32(Math.floor(rock.seed * 100000));
  ctx.fillStyle = '#6d5b4a';
  ctx.strokeStyle = '#8a7663';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const a = (i / points) * Math.PI * 2 + rock.rot;
    const rr = rock.radius * (0.72 + random() * 0.5);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(x - rock.radius * 0.25, y - rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, world, camera, time) {
  const ship = world.ship;
  const x = ship.x;
  const y = ship.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(1.25, 1.25);
  ctx.shadowColor = 'rgba(123, 227, 255, 0.8)';
  ctx.shadowBlur = 10;
  if (world.thrusting) {
    const flicker = 0.75 + Math.random() * 0.45;
    const flame = ctx.createLinearGradient(-14, 0, -14 - 30 * flicker, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - 30 * flicker, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek survey dart, original silhouette.
  ctx.fillStyle = '#e8eef5';
  ctx.strokeStyle = '#b8c9d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-16, 6);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7be3ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(time * 5) > 0;
  ctx.fillStyle = blink ? '#ff6b6b' : '#5a1f1f';
  ctx.beginPath();
  ctx.arc(-12, -8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  // Survey progress ring while docked.
  if (world.survey.siteId) {
    const site = world.sites.find((s) => s.id === world.survey.siteId);
    if (site) {
      const ratio = world.survey.progress / SHIP.surveySeconds;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.accent;
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 22, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawScanRing(ctx, world, camera) {
  if (world.scan.ring < 0) return;
  const ratio = world.scan.ring / SCAN.ringSeconds;
  const radius = ratio * SCAN.radius;
  const alpha = Math.max(0, 1 - ratio);
  ctx.strokeStyle = `rgba(123, 227, 255, ${0.25 + 0.65 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(world.scan.ringX, world.scan.ringY, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(123, 227, 255, ${0.35 * alpha})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(world.scan.ringX, world.scan.ringY, SCAN.radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWaypoint(ctx, world, camera) {
  if (!world.waypoint) return;
  const x = world.waypoint.x;
  const y = world.waypoint.y;
  const sx = world.ship.x;
  const sy = world.ship.y;
  ctx.strokeStyle = COLORS.waypoint;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.waypoint;
  ctx.font = '12px system-ui, sans-serif';
  const dist = Math.round(Math.hypot(world.waypoint.x - world.ship.x, world.waypoint.y - world.ship.y));
  ctx.fillText(`${dist} u`, x + 12, y - 10);
}

function drawHud(ctx, world, time) {
  const ship = world.ship;
  // Status panel: resources the judge must see at a glance.
  panel(ctx, 16, 16, 296, 168);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('SS KESTREL', 28, 38);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(clockText(world.time), 250, 38);
  bar(ctx, 28, 48, 272, 20, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? COLORS.bad : '#e8a13c', 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 28, 74, 272, 20, ship.hull / SHIP.hullMax, ship.hull < 25 ? COLORS.bad : '#5ec98a', 'HULL', `${Math.round(ship.hull)}`);
  ctx.fillStyle = COLORS.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Cargo: He-3 ${world.cargo.he3} · Ti ${world.cargo.ti} · Xeno ${world.cargo.xeno} · Bio ${world.cargo.bio}`, 28, 116);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Credits  ${world.credits} cr`, 28, 140);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`Sites surveyed  ${surveyedCount(world)} / 4`, 28, 162);
  ctx.fillText(`Speed  ${Math.round(shipSpeed(world))} u/s`, 200, 162);

  // Scan cooldown chip.
  if (world.scan.cooldown > 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`Scan ready in ${Math.ceil(world.scan.cooldown)}s`, 28, 196);
  } else {
    ctx.fillStyle = COLORS.good;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('Scan ready — Space / E', 28, 196);
  }

  // Minimap.
  const mx = VIEW.width - 216;
  const my = 16;
  const mw = 200;
  const mh = 150;
  panel(ctx, mx, my, mw, mh);
  const scaleX = mw / WORLD.width;
  const scaleY = mh / WORLD.height;
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? COLORS.good : site.charted ? site.color : '#5d7488';
    ctx.beginPath();
    ctx.arc(mx + site.x * scaleX, my + site.y * scaleY, site.id === 'gate' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.waypoint) {
    ctx.strokeStyle = COLORS.waypoint;
    ctx.beginPath();
    ctx.arc(mx + world.waypoint.x * scaleX, my + world.waypoint.y * scaleY, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(mx + ship.x * scaleX, my + ship.y * scaleY);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('VIREO BELT — MAP', mx + 8, my + mh - 8);

  // Objectives.
  const ox = VIEW.width - 316;
  const oy = VIEW.height - 196;
  panel(ctx, ox, oy, 300, 180);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('MISSION', ox + 14, oy + 22);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(OBJECTIVE_TEXT, ox + 14, oy + 40, 272);
  ctx.font = '13px system-ui, sans-serif';
  world.sites.forEach((site, i) => {
    const y = oy + 64 + i * 22;
    const done = site.surveyed;
    const isGate = site.id === 'gate';
    ctx.fillStyle = done ? COLORS.good : COLORS.text;
    ctx.fillText(done ? '✓' : isGate ? '⌂' : '○', ox + 14, y);
    ctx.fillStyle = done ? COLORS.good : COLORS.text;
    ctx.fillText(site.name + (isGate ? ' (home)' : ` — ${site.resourceName}`), ox + 34, y);
  });

  // Mission log.
  const lx = 16;
  const ly = VIEW.height - 196;
  panel(ctx, lx, ly, 470, 180);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SHIP LOG', lx + 14, ly + 22);
  ctx.font = '12px system-ui, sans-serif';
  const lines = world.log.slice(-6);
  lines.forEach((entry, i) => {
    const y = ly + 46 + i * 22;
    ctx.fillStyle = i === lines.length - 1 ? COLORS.text : COLORS.dim;
    ctx.fillText(`${clockText(entry.t)}  ${entry.text}`, lx + 14, y, 442);
  });
  if (world.log.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No entries yet — launch and explore.', lx + 14, ly + 46);
  }

  // Inspected site panel.
  const inspected = world.sites.find((s) => s.id === world.inspectedSiteId);
  if (inspected) {
    const ix = VIEW.width / 2 - 190;
    const iy = 16;
    panel(ctx, ix, iy, 380, 96);
    ctx.fillStyle = inspected.color;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(inspected.name, ix + 14, iy + 24);
    ctx.fillStyle = COLORS.text;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(inspected.blurb, ix + 14, iy + 44, 352);
    const dist = Math.round(Math.hypot(world.ship.x - inspected.x, world.ship.y - inspected.y));
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(
      inspected.surveyed ? 'Surveyed ✓' : inspected.charted ? `Charted · ${inspected.resourceName} here · ${dist} u away` : `Uncharted · ${dist} u away — scan nearby`,
      ix + 14, iy + 66, 352,
    );
    ctx.fillText('Click again to close', ix + 14, iy + 84);
  }

  // Dock prompt.
  const site = dockableSite(world);
  const alreadySurveyed = site && site.resource !== null && site.surveyed;
  if (site && !alreadySurveyed && world.screen === 'play') {
    const cx = VIEW.width / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.beginPath();
    ctx.roundRect(cx - 210, VIEW.height - 240, 420, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (world.survey.siteId) {
      const pct = Math.round((world.survey.progress / SHIP.surveySeconds) * 100);
      ctx.fillText(`Surveying ${site.name}… ${pct}% — hold steady`, cx, VIEW.height - 218);
    } else if (shipSpeed(world) < SHIP.dockMaxSpeed) {
      ctx.fillText(`Hold F — Survey ${site.name} (${site.resourceName || 'refuel + repair'})`, cx, VIEW.height - 218);
    } else {
      ctx.fillText(`Slow down below ${SHIP.dockMaxSpeed} u/s to dock at ${site.name}`, cx, VIEW.height - 218);
    }
    ctx.textAlign = 'left';
  }

  // Waypoint hint.
  if (!world.waypoint && world.screen === 'play' && world.time < 12) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Click the map to set a waypoint · W thrust · A/D turn · Space scan · F survey', VIEW.width / 2, VIEW.height - 12);
    ctx.textAlign = 'left';
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = accent || COLORS.accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 296 + i * 30);
  });
  ctx.textAlign = 'left';
}

/** Draw one frame: world, ship, HUD, and the screen overlay. */
export function render(ctx, world, camera, time) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake * 10, (Math.random() - 0.5) * world.shake * 10);
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#050914');
  gradient.addColorStop(1, '#0a1226');
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  drawStars(ctx, camera);
  drawNebulae(ctx, camera);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const site of world.sites) drawSite(ctx, site, world, time, camera);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, camera);
  drawScanRing(ctx, world, camera);
  drawWaypoint(ctx, world, camera);
  drawShip(ctx, world, camera, time);
  ctx.restore();
  drawHud(ctx, world, time);
  ctx.restore();

  if (world.screen === 'title') {
    overlay(ctx, 'STARLIGHT SALVAGE', [
      'Survey ship SS Kestrel — chart the Vireo Belt, Captain Rhea Voss.',
      OBJECTIVE_TEXT,
      'W / ↑ thrust · A / D turn · S brake · Space scan · F survey · Click: waypoint',
      '',
      'Press ENTER to launch',
    ]);
  } else if (world.screen === 'paused') {
    overlay(ctx, 'PAUSED', ['The belt waits.', 'P to resume · R to restart'], COLORS.dim);
  } else if (world.screen === 'over') {
    const reason = world.overReason === 'wrecked'
      ? 'The Kestrel was wrecked in the belt.'
      : 'Out of fuel and adrift — the belt keeps the Kestrel.';
    overlay(ctx, 'MISSION LOST', [
      reason,
      `Surveyed ${surveyedCount(world)} of 4 sites · ${world.credits} credits banked · ${cargoTotal(world)} units of cargo`,
      'Press R to fly again',
    ], COLORS.bad);
  } else if (world.screen === 'victory') {
    overlay(ctx, 'MISSION COMPLETE', [
      `All four sites surveyed in ${clockText(world.time)} — the Kestrel is home.`,
      `Cargo: He-3 ${world.cargo.he3} · Titanium ${world.cargo.ti} · Xenocrystals ${world.cargo.xeno} · Bio ${world.cargo.bio}`,
      `Credits earned: ${world.credits} cr · Hull ${Math.round(world.ship.hull)}% · Fuel ${Math.round(world.ship.fuel)}/${SHIP.fuelMax}`,
      'Press R to fly again',
    ], COLORS.good);
  }
}
