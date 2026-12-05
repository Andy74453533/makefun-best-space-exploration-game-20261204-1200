// Keyboard and mouse: the keys held now, the keys tapped this frame, and the last
// click on the canvas. main.js turns those into the world's input each frame.
import { KEYS } from './config.js';

/** The keys that steer or act while held. */
const HELD = new Set([...KEYS.thrust, ...KEYS.brake, ...KEYS.left, ...KEYS.right, ...KEYS.scan, ...KEYS.dock]);

export function createInput(canvas) {
  const down = new Set();
  const tapped = new Set();
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    tapped.add(event.code);
    if (HELD.has(event.code) || KEYS.scan.includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    mouse = { ...click };
  }
  function onBlur() {
    down.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  const has = (codes) => codes.some((c) => down.has(c));

  return {
    /** -1 left, 0 none, 1 right, from A/D or the arrow keys. */
    turn() {
      return (has(KEYS.right) ? 1 : 0) - (has(KEYS.left) ? 1 : 0);
    },
    thrust: () => has(KEYS.thrust),
    brake: () => has(KEYS.brake),
    scanHeld: () => has(KEYS.scan),
    dockHeld: () => has(KEYS.dock),
    /** True once for a key tapped since the last frame (pause, restart, mute, confirm). */
    tapped(code) {
      return tapped.has(code);
    },
    tappedAny(codes) {
      return codes.some((c) => tapped.has(c));
    },
    /** The mouse position over the canvas, in CSS pixels. */
    mouse() {
      return mouse;
    },
    /** The click since the last frame, or null; reading it consumes it. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Call at the end of each frame so taps do not repeat. */
    endFrame() {
      tapped.clear();
    },
  };
}
