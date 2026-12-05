// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, won and lost.
//
// ?seed=N fixes the starfield and the belt. ?shot=title|survey|discovery|
// complete (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { VIEW, KEYS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, finalScore } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { playCue, setThrustHum, toggleMute, isMuted } from './sound.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'starward-best-score';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

let screen = 'title';
let best = readBest();

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, scene.best, isMuted(), performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  /** A click on the canvas sets the ship's course to that point in the world. */
  function applyClick(click) {
    if (click === null) return;
    const rect = canvas.getBoundingClientRect();
    const sx = (click.x / rect.width) * VIEW.width;
    const sy = (click.y / rect.height) * VIEW.height;
    const cam = renderer.cameraFor(world, screen, performance.now() / 1000);
    world.target = { x: cam.x + (sx - VIEW.width / 2), y: cam.y + (sy - VIEW.height / 2) };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const nowSeconds = now / 1000;

    if (input.tappedAny(KEYS.mute)) {
      const muted = toggleMute();
      status.textContent = muted ? 'Sound muted.' : 'Sound on.';
    }

    if (screen === 'title') {
      if (input.tappedAny(KEYS.confirm) || input.takeClick() !== null) {
        screen = 'play';
        status.textContent = 'Survey launched. Scan every world, then file the chart at Wayfarer Station.';
      }
      renderer.draw(world, screen, best, isMuted(), nowSeconds);
      input.endFrame();
      return;
    }

    if (screen === 'paused') {
      if (input.tappedAny(KEYS.pause) || input.tappedAny(KEYS.confirm)) screen = 'play';
      if (input.tappedAny(KEYS.restart)) restart();
      renderer.draw(world, screen, best, isMuted(), nowSeconds);
      input.endFrame();
      return;
    }

    if (screen === 'won' || screen === 'lost') {
      if (input.tappedAny(KEYS.restart)) restart();
      if (input.tappedAny(KEYS.confirm)) {
        screen = 'title';
        restart();
      }
      renderer.draw(world, screen, best, isMuted(), nowSeconds);
      input.endFrame();
      return;
    }

    // Playing.
    if (input.tappedAny(KEYS.pause)) {
      screen = 'paused';
      setThrustHum(false);
      renderer.draw(world, screen, best, isMuted(), nowSeconds);
      input.endFrame();
      return;
    }
    if (input.tappedAny(KEYS.restart)) {
      restart();
      renderer.draw(world, screen, best, isMuted(), nowSeconds);
      input.endFrame();
      return;
    }
    applyClick(input.takeClick());
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 16) {
      stepWorld(world, {
        turn: input.turn(),
        thrust: input.thrust(),
        brake: input.brake(),
        scanHeld: input.scanHeld(),
        dockHeld: input.dockHeld(),
        autopilot: world.target !== null,
      }, STEP);
      accumulator -= STEP;
      guard += 1;
    }
    for (const cue of world.events) playCue(cue);
    world.events.length = 0;
    setThrustHum(world.ship.thrusting && world.outcome === 'playing');
    if (world.outcome === 'won') {
      screen = 'won';
      const score = finalScore(world);
      if (score > best) {
        best = score;
        saveBest(best);
      }
      status.textContent = `Survey complete. Score ${score}.`;
    } else if (world.outcome === 'lost') {
      screen = 'lost';
      setThrustHum(false);
      status.textContent = 'The survey is over. Press R to try again.';
    }
    renderer.draw(world, screen, best, isMuted(), nowSeconds);
    input.endFrame();
  }

  function restart() {
    const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
    // Swap the fresh world's fields into the live one so the renderer and the
    // input keep pointing at the same object.
    for (const key of Object.keys(fresh)) world[key] = fresh[key];
    screen = 'play';
    status.textContent = 'Survey launched. Scan every world, then file the chart at Wayfarer Station.';
  }

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
