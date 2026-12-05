// Starlight Salvage — boot and main loop.
// Loads the world, wires input, sound and rendering, and runs the game.
// With ?shot=cover|scan|dock|victory in the URL it stages that scene from the
// real rules instead, draws one frame, and marks window.__shotReady.
import { VIEW } from './config.js';
import { createSoundBank } from './audio.js';
import { createInput, endFrame, handleClick, readSteering } from './input.js';
import { cameraFor, render } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY,
  createWorld, launch, step, togglePause,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sounds = createSoundBank();

let world = createWorld(seed);

const input = createInput(canvas, {
  onPause() {
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSED) togglePause(world);
  },
  onMute() {
    const muted = sounds.toggleMute();
    document.getElementById('mute').textContent = muted ? 'MUTED (M)' : 'SOUND ON (M)';
  },
  onRestart() {
    if (world.screen === SCREEN_OVER || world.screen === SCREEN_VICTORY || world.screen === SCREEN_PAUSED) {
      world = createWorld(seed);
      launch(world);
    }
  },
  onConfirm() {
    if (world.screen === SCREEN_TITLE) launch(world);
    else if (world.screen === SCREEN_OVER || world.screen === SCREEN_VICTORY) {
      world = createWorld(seed);
      launch(world);
    }
  },
  onClick(x, y) {
    sounds.unlock();
    if (world.screen !== SCREEN_PLAY) return;
    handleClick(world, x, y, cameraFor(world));
  },
});

function playEvents(events) {
  for (const event of events) {
    if (event === 'scan') sounds.scanPing();
    else if (event === 'dock') sounds.dockClunk();
    else if (event === 'pickup') sounds.pickupChime();
    else if (event === 'hit') sounds.collisionThud();
    else if (event === 'alarm') sounds.alarm();
    else if (event === 'victory') sounds.victoryArpeggio();
    else if (event === 'over') sounds.collisionThud();
  }
}

function frame(now, last) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  if (world.screen === SCREEN_PLAY) {
    const steering = readSteering(input);
    const events = step(world, dt, steering);
    playEvents(events);
    if (world.thrusting) sounds.startThrust();
    else sounds.stopThrust();
  } else {
    sounds.stopThrust();
  }
  endFrame(input);
  render(ctx, world, cameraFor(world), now / 1000);
  requestAnimationFrame((next) => frame(next, now));
}

if (shot) {
  // Screenshot mode: stage the scene from the real rules, draw one frame.
  document.getElementById('bar').style.display = 'none';
  stageShot(shot, world);
  render(ctx, world, cameraFor(world), 1.5);
  window.__shotReady = true;
  document.title = `Starlight Salvage — shot ${shot}`;
} else {
  document.getElementById('hint').textContent =
    'W / ↑ thrust · A / D turn · S brake · Space scan · F survey · Click: waypoint · P pause · M mute · R restart';
  requestAnimationFrame((now) => frame(now, now));
}
