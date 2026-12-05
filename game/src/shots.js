// The screenshot scenes behind ?shot=title|survey|discovery|complete. Each one
// plays the real rules forward from a fresh world (or a staged near-finished one
// for the win scene) with a simple autopilot — fly to the nearest uncharted
// body, scan it, harvest it, mind the fuel — so every frame is what a real
// game looks like, and the same seed always gives the same frame.
import { SCAN, DOCK, SCOOP } from './config.js';
import { nearestUndiscovered, findBody, discoveryCount, addLog, stepWorld, allBodies } from './world.js';

const TITLE_SECONDS = 6;
/** The cover scene: how long the pilot surveys before the frame is taken. */
const SURVEY_SECONDS = 240;
/** The discovery scene: how long the pilot may travel to the anomaly. */
const DISCOVERY_SECONDS = 600;
/** The win scene: how long the pilot may take to finish and file the chart. */
const COMPLETE_SECONDS = 600;
const STEP_SECONDS = 1 / 60;

function distanceTo(state, body) {
  return Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
}

/** The nearest discovered body that still holds a harvest. */
function nearestUnharvested(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of allBodies(state)) {
    if (!b.discovered || b.harvested || !b.yield || Object.keys(b.yield).length === 0) continue;
    const d = Math.hypot(b.x - state.ship.x, b.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/**
 * One step of the pilot: scan what is in range, harvest what is scanned, fly to
 * the next uncharted body, and detour to the station when the tank runs low.
 * Returns the world's input for this step.
 */
function pilotInput(state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const station = findBody(state, 'station');
  const nearStation = station && distanceTo(state, station) < DOCK.range;
  // Skimming the gas giant tops the tank up for free: do it whenever the
  // ship is in the clouds and the tank is not full.
  const giant = findBody(state, 'kargath');
  if (giant && ship.fuel < 95 && distanceTo(state, giant) < SCOOP.range) {
    state.target = null;
    return { dockHeld: true, brake: speed > 15 };
  }
  // Low fuel: make for the station and dock until the tank is full again.
  if (ship.fuel < 35 && !nearStation && discoveryCount(state) < 10) {
    state.target = { x: station.x, y: station.y };
    return { autopilot: true };
  }
  if (nearStation && ship.fuel < 95) {
    state.target = null;
    return { dockHeld: true, brake: speed > 15 };
  }
  // The survey is done: file the chart.
  if (discoveryCount(state) >= 10) {
    if (nearStation) {
      state.target = null;
      return { dockHeld: true, brake: speed > 15 };
    }
    state.target = { x: station.x, y: station.y };
    return { autopilot: true };
  }
  // Work the nearest uncharted body first — but harvest one already scanned
  // before flying on: the ship is standing right beside it, and the cargo
  // is what pays for the next tank of fuel.
  const undiscovered = nearestUndiscovered(state);
  const unharvested = nearestUnharvested(state);
  let target = undiscovered ?? unharvested;
  if (unharvested !== null && undiscovered !== null) {
    const du = Math.hypot(unharvested.x - ship.x, unharvested.y - ship.y);
    if (du < 900) target = unharvested;
  }
  if (target === null) {
    state.target = null;
    return { brake: true };
  }
  const d = distanceTo(state, target);
  if (!target.discovered && d < SCAN.range - 20) {
    state.target = null;
    return { scanHeld: true, brake: speed > 15 };
  }
  if (target.discovered && target.yield && Object.keys(target.yield).length > 0 && !target.harvested && d < DOCK.range - 10) {
    state.target = null;
    return { dockHeld: true, brake: speed > 15 };
  }
  state.target = { x: target.x, y: target.y };
  return { autopilot: true };
}

/** Step the world forward with the pilot until `done` says stop or time runs out. */
function runPilot(world, seconds, done) {
  const steps = Math.floor(seconds / STEP_SECONDS);
  for (let i = 0; i < steps; i++) {
    if (world.outcome !== 'playing') break;
    if (done !== undefined && done(world)) break;
    stepWorld(world, pilotInput(world), STEP_SECONDS);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * 'title' is the title screen over the live system; 'survey' is mid-survey
 * with a full log and cargo; 'discovery' is the moment the anomaly is found;
 * 'complete' plays a near-finished survey through to the filed chart.
 */
export function stageShot(name, world) {
  if (name === 'survey') {
    runPilot(world, SURVEY_SECONDS, (w) => discoveryCount(w) >= 3 && w.cargo.ore + w.cargo.ice + w.cargo.data >= 40);
    return { screen: 'play', best: 0 };
  }
  if (name === 'discovery') {
    runPilot(world, DISCOVERY_SECONDS, (w) => {
      const shimmer = findBody(w, 'shimmer');
      return shimmer !== null && shimmer.discovered;
    });
    return { screen: 'play', best: 0 };
  }
  if (name === 'complete') {
    // A survey one discovery short, the Kestrel fuelled and parked by the anomaly:
    // the pilot finds it, then flies home and files the chart for real.
    for (const p of world.planets) {
      if (p.id !== 'umbra') {
        p.discovered = true;
        p.harvested = true;
      }
    }
    for (const s of world.sites) {
      if (s.id === 'meridian') {
        s.discovered = true;
        s.harvested = true;
      }
    }
    world.cargo = { ore: 40, ice: 50, data: 55 };
    world.credits = 210;
    world.ship.x = 2250;
    world.ship.y = -1950;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.fuel = 100;
    addLog(world, 'Discovered Cinder — a scorched iron world, its canyons glittering with exposed ore.', 'find');
    addLog(world, 'Discovered Verdant — green continents and cloud seas, the first living world on the chart.', 'find');
    addLog(world, 'Discovered Derelict SS Meridian — a colony ship, dark for forty years. Her logs are still aboard.', 'find');
    addLog(world, 'One wonder left: the Shimmer, out past Umbra. Then home to file the chart.', 'info');
    runPilot(world, COMPLETE_SECONDS, (w) => w.outcome !== 'playing');
    return { screen: world.outcome === 'won' ? 'won' : 'play', best: 0 };
  }
  // Anything else is the title: let the system turn for a few seconds.
  for (let i = 0; i < TITLE_SECONDS / STEP_SECONDS; i++) {
    stepWorld(world, {}, STEP_SECONDS);
  }
  return { screen: 'title', best: 0 };
}
