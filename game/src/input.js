// Starlight Salvage — keyboard and mouse input.
// Keys steer the ship; the mouse sets a waypoint or inspects a site.
import { siteAt } from './world.js';

const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  scan: ['Space', 'KeyE'],
  survey: ['KeyF'],
  pause: ['KeyP'],
  mute: ['KeyM'],
  restart: ['KeyR'],
  confirm: ['Enter'],
};

/** Fresh input state, wired to the page's listeners. */
export function createInput(canvas, hooks) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    waypoint: null,
    pressedScan: false,
  };

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(codeOf(event));
    if (KEYS.scan.includes(event.code)) input.pressedScan = true;
    if (KEYS.pause.includes(event.code)) hooks.onPause();
    if (KEYS.mute.includes(event.code)) hooks.onMute();
    if (KEYS.restart.includes(event.code)) hooks.onRestart();
    if (KEYS.confirm.includes(event.code)) hooks.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(codeOf(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
    input.mouse.clickX = x;
    input.mouse.clickY = y;
    hooks.onClick(x, y);
  });
  return input;
}

/** Read the held keys as one steering command for this step. */
export function readSteering(input) {
  const has = (list) => list.some((code) => input.keys.has(code));
  const rotate = (has(KEYS.left) ? -1 : 0) + (has(KEYS.right) ? 1 : 0);
  return {
    thrust: has(KEYS.thrust),
    rotate,
    brake: has(KEYS.brake),
    scan: input.pressedScan,
    survey: has(KEYS.survey),
  };
}

/** Clear one-frame flags after the step has read them. */
export function endFrame(input) {
  input.pressedScan = false;
  input.mouse.clicked = false;
}

/** Turn a click on the canvas into a waypoint, or an inspected site. */
export function handleClick(world, viewX, viewY, camera) {
  const wx = viewX + camera.x;
  const wy = viewY + camera.y;
  const site = siteAt(world, wx, wy, 10);
  if (site) {
    world.inspectedSiteId = world.inspectedSiteId === site.id ? null : site.id;
    return;
  }
  world.inspectedSiteId = null;
  world.waypoint = { x: wx, y: wy };
}
