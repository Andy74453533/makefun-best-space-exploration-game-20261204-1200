// The world of the Veridia Reach: the ship, the bodies, the belt, the cargo and the
// survey itself. Everything the game simulates lives here; nothing here draws or
// listens to keys — main.js feeds it input and render.js paints what it holds.
import { WORLD, SHIP, HAZARD, SCAN, DOCK, SCOOP, STATION, SURVEY_GOAL, SCORE, PLANETS, SITES, BELT } from './config.js';
import { range } from './random.js';

const TAU = Math.PI * 2;

/** Mission clock as mm:ss. */
export function clockOf(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Where a planet is at mission time `t` (they drift slowly around the star). */
export function planetPosition(planet, t) {
  const angle = planet.angle + (TAU * t) / planet.period;
  return { x: Math.cos(angle) * planet.orbit, y: Math.sin(angle) * planet.orbit };
}

/** Every body the ship can reach: the planets (at their current place) and the fixed sites. */
export function allBodies(state) {
  const out = [];
  for (const p of state.planets) {
    const at = planetPosition(p, state.time);
    out.push({ ...p, x: at.x, y: at.y });
  }
  for (const s of state.sites) out.push({ ...s });
  return out;
}

/** The body with `id`, at its current place, or null. */
export function findBody(state, id) {
  return allBodies(state).find((b) => b.id === id) ?? null;
}

/** How many discoveries the survey holds. */
export function discoveryCount(state) {
  return state.planets.filter((p) => p.discovered).length + state.sites.filter((s) => s.kind !== 'station' && s.discovered).length;
}

/** The nearest body the ship has not discovered yet (for the autopilot and the hint line). */
export function nearestUndiscovered(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of allBodies(state)) {
    if (b.kind === 'station' || b.discovered) continue;
    const d = Math.hypot(b.x - state.ship.x, b.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** A fresh world: the Kestrel parked beside Wayfarer Station, tanks full, chart empty. */
export function createWorld(rng) {
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: range(rng, -WORLD.half, WORLD.half), y: range(rng, -WORLD.half, WORLD.half), r: range(rng, 0.6, 2.1), tw: range(rng, 0, TAU) });
  }
  const nebulae = [];
  const nebulaColours = ['rgba(90,60,160,0.16)', 'rgba(40,110,140,0.14)', 'rgba(160,70,90,0.12)', 'rgba(60,90,180,0.13)'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({ x: range(rng, -2400, 2400), y: range(rng, -2400, 2400), r: range(rng, 420, 900), colour: nebulaColours[i % nebulaColours.length] });
  }
  const asteroids = [];
  for (let i = 0; i < BELT.count; i++) {
    const angle = range(rng, 0, TAU);
    const radius = range(rng, BELT.inner, BELT.outer);
    const speed = range(rng, 2, 6);
    asteroids.push({
      x: Math.cos(angle) * radius, y: Math.sin(angle) * radius,
      vx: -Math.sin(angle) * speed, vy: Math.cos(angle) * speed,
      r: range(rng, 10, 26), rot: range(rng, 0, TAU), vr: range(rng, -0.4, 0.4),
    });
  }
  return {
    rng,
    time: 0,
    outcome: 'playing', // 'playing' | 'won' | 'lost'
    loseReason: '',
    ship: { x: 700, y: -330, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false },
    planets: PLANETS.map((p) => ({ ...p, discovered: false, harvested: false })),
    sites: SITES.map((s) => ({ ...s, discovered: false, harvested: false })),
    asteroids,
    stars,
    nebulae,
    cargo: { ore: 0, ice: 0, data: 0 },
    credits: 60,
    log: [{ t: '00:00', text: 'Survey launched from Wayfarer Station. Chart the Reach: scan every world, then file the chart here.', kind: 'info' }],
    scan: { target: null, progress: 0 },
    dock: { target: null, progress: 0 },
    target: null, // mouse nav target, or null
    particles: [],
    pulses: [],
    events: [], // sound cues main.js consumes each frame: 'scan' | 'collect' | 'sell' | 'hit' | 'alarm' | 'win' | 'lose'
    lowFuelWarned: false,
  };
}

/** Add a line to the discovery log. */
export function addLog(state, text, kind = 'info') {
  state.log.push({ t: clockOf(state.time), text, kind });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function addParticles(state, x, y, count, colour, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, maxLife: 0.5 + Math.random() * 0.5, colour, size: 1.5 + Math.random() * 2.5 });
  }
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

/**
 * Steering toward a point: turn toward it, burn when roughly lined up, retro-burn
 * when close and fast. The mouse autopilot and the screenshot pilot share it.
 */
export function autopilotInput(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= TAU;
  while (diff < -Math.PI) diff += TAU;
  const speed = Math.hypot(ship.vx, ship.vy);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  // Slow down for the approach: brake once the stopping distance covers the gap.
  const stopDist = (speed * speed) / (2 * SHIP.brake) + 30;
  const brake = dist < stopDist && speed > 40;
  const thrust = !brake && Math.abs(diff) < 0.6 && dist > 24;
  return { turn, thrust, brake };
}

function nearestBodyInRange(state, rangeExtra) {
  let best = null;
  let bestD = Infinity;
  for (const b of allBodies(state)) {
    const d = Math.hypot(b.x - state.ship.x, b.y - state.ship.y) - b.radius;
    if (d < rangeExtra && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** One fixed step of the simulation. `input` carries the keys and the mouse target. */
export function stepWorld(state, input, dt) {
  if (state.outcome !== 'playing') return;
  const ship = state.ship;
  state.time += dt;

  // --- steering and thrust -------------------------------------------------
  let turn = input.turn ?? 0;
  let thrust = input.thrust ?? false;
  let brake = input.brake ?? false;
  if (input.autopilot && state.target) {
    const auto = autopilotInput(state, state.target.x, state.target.y);
    turn = auto.turn;
    thrust = auto.thrust;
    brake = auto.brake;
    const d = Math.hypot(state.target.x - ship.x, state.target.y - ship.y);
    if (d < 30 && Math.hypot(ship.vx, ship.vy) < 25) state.target = null;
  }
  ship.angle += turn * SHIP.turnRate * dt;
  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
    ship.thrusting = true;
    addParticles(state, ship.x - Math.cos(ship.angle) * 16, ship.y - Math.sin(ship.angle) * 16, 2, '#ffb347', 60);
  }
  if (brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The edge of the charted Reach pushes the ship back in.
  if (ship.x < -WORLD.half) { ship.x = -WORLD.half; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.half) { ship.x = WORLD.half; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -WORLD.half) { ship.y = -WORLD.half; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.half) { ship.y = WORLD.half; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invuln > 0) ship.invuln -= dt;

  // --- the star burns, planets and rocks drift ------------------------------
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < WORLD.starRadius + SHIP.radius) {
    const push = (WORLD.starRadius + SHIP.radius - starD) || 1;
    ship.x += (ship.x / (starD || 1)) * push;
    ship.y += (ship.y / (starD || 1)) * push;
  }
  for (const rock of state.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.vr * dt;
    if (Math.hypot(rock.x, rock.y) > WORLD.half) {
      rock.x *= -0.98;
      rock.y *= -0.98;
    }
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.r + SHIP.radius && ship.invuln <= 0) {
      ship.hull = Math.max(0, ship.hull - HAZARD.hullHit);
      ship.invuln = HAZARD.invulnerableSeconds;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * 160;
      ship.vy = ny * 160;
      addParticles(state, ship.x, ship.y, 14, '#ff7a5c', 140);
      state.events.push('hit');
      addLog(state, `Hull breach — asteroid strike, hull at ${Math.round(ship.hull)}%.`, 'warn');
      if (ship.hull <= 0) {
        state.outcome = 'lost';
        state.loseReason = 'destroyed';
        state.events.push('lose');
        addLog(state, 'The Kestrel broke apart in the belt.', 'warn');
        return;
      }
    }
  }

  // --- scanning: hold Space near an undiscovered body -----------------------
  const scanBody = nearestBodyInRange(state, SCAN.range);
  if (input.scanHeld && scanBody && scanBody.kind !== 'station' && !scanBody.discovered) {
    if (state.scan.target !== scanBody.id) state.scan = { target: scanBody.id, progress: 0 };
    state.scan.progress += dt / SCAN.seconds;
    state.pulses.push({ x: scanBody.x, y: scanBody.y, r: scanBody.radius + 10 + state.scan.progress * 120, life: 0, maxLife: 0.2 });
    if (state.scan.progress >= 1) {
      const entry = state.planets.find((p) => p.id === scanBody.id) ?? state.sites.find((s) => s.id === scanBody.id);
      entry.discovered = true;
      state.scan = { target: null, progress: 0 };
      state.events.push('scan');
      addParticles(state, scanBody.x, scanBody.y, 18, '#8fd0ff', 90);
      addLog(state, `Discovered ${scanBody.name} — ${scanBody.blurb}`, 'find');
    }
  } else {
    state.scan = { target: null, progress: 0 };
  }

  // --- docking and harvesting: hold E near a body ----------------------------
  // Scooping fuel from the gas giant works in its wide scoop ring, no channel.
  const giant = state.planets.find((p) => p.kind === 'gas');
  if (input.dockHeld && giant) {
    const at = planetPosition(giant, state.time);
    const d = Math.hypot(at.x - ship.x, at.y - ship.y) - giant.radius;
    if (d < SCOOP.range && ship.fuel < SHIP.fuelMax) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SCOOP.fuelPerSecond * dt);
      if (Math.random() < dt * 2) state.events.push('scoop');
    }
  }
  const dockBody = nearestBodyInRange(state, DOCK.range);
  if (input.dockHeld && dockBody) {
    if (dockBody.kind === 'station') {
      if (state.dock.target !== 'station') state.dock = { target: 'station', progress: 0 };
      state.dock.progress += dt / 1.0;
      if (state.dock.progress >= 1) {
        state.dock = { target: null, progress: 0 };
        const sold = state.cargo.ore * STATION.price.ore + state.cargo.ice * STATION.price.ice + state.cargo.data * STATION.price.data;
        if (sold > 0) {
          state.credits += sold;
          addLog(state, `Sold cargo at Wayfarer Station for ${sold} credits.`, 'info');
        }
        state.cargo = { ore: 0, ice: 0, data: 0 };
        const need = SHIP.fuelMax - ship.fuel;
        const cost = Math.min(STATION.refuelCost, state.credits);
        const bought = need <= 0 ? 0 : (cost / STATION.refuelCost) * need;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + bought);
        state.credits -= cost;
        state.events.push('sell');
        addLog(state, `Refuelled to ${Math.round(ship.fuel)}% for ${cost} credits.`, 'info');
        if (discoveryCount(state) >= SURVEY_GOAL) {
          state.outcome = 'won';
          state.events.push('win');
          addLog(state, 'Chart filed at Wayfarer Station. The Veridia Reach is mapped — survey complete!', 'find');
        }
      }
    } else if (!dockBody.harvested && dockBody.yield && Object.keys(dockBody.yield).length > 0) {
      if (state.dock.target !== dockBody.id) state.dock = { target: dockBody.id, progress: 0 };
      state.dock.progress += dt / DOCK.seconds;
      if (state.dock.progress >= 1) {
        const entry = state.planets.find((p) => p.id === dockBody.id) ?? state.sites.find((s) => s.id === dockBody.id);
        entry.harvested = true;
        state.dock = { target: null, progress: 0 };
        const got = [];
        for (const [kind, amount] of Object.entries(dockBody.yield)) {
          state.cargo[kind] += amount;
          got.push(`${amount} ${kind}`);
        }
        state.events.push('collect');
        addParticles(state, ship.x, ship.y, 16, '#ffd76a', 110);
        addLog(state, `Harvested ${got.join(', ')} from ${dockBody.name}.`, 'find');
      }
    } else {
      state.dock = { target: null, progress: 0 };
    }
  } else {
    state.dock = { target: null, progress: 0 };
  }

  // --- stranded: out of fuel, adrift, nowhere to dock ------------------------
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 10) {
    const station = findBody(state, 'station');
    const nearStation = station && Math.hypot(station.x - ship.x, station.y - ship.y) - station.radius < DOCK.range + 40;
    if (!nearStation) {
      state.outcome = 'lost';
      state.loseReason = 'stranded';
      state.events.push('lose');
      addLog(state, 'Fuel dry, adrift between the stars. The survey ends here.', 'warn');
      return;
    }
  }
  if (ship.fuel < 20 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    state.events.push('alarm');
    addLog(state, 'Fuel low — make for Wayfarer Station or skim Kargath.', 'warn');
  }
  if (ship.fuel > 30) state.lowFuelWarned = false;

  // --- particles and pulses age ------------------------------------------------
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const p of state.pulses) p.life += dt;
  state.pulses = state.pulses.filter((p) => p.life < p.maxLife);
}

/** The final score once the chart is filed. */
export function finalScore(state) {
  return state.credits + discoveryCount(state) * SCORE.perDiscovery + SCORE.winBonus + Math.max(0, SCORE.fastSeconds - Math.floor(state.time));
}
