// Everything the eye sees: the star system, the Kestrel, the HUD with its fuel,
// cargo and discovery log, the minimap, and the title and end screens. It reads
// the world and paints it; it never changes the world.
import { WORLD, VIEW, SHIP, SCAN, DOCK, SCOOP, SURVEY_GOAL, STATION } from './config.js';
import { planetPosition, allBodies, discoveryCount, clockOf, finalScore } from './world.js';

const TAU = Math.PI * 2;

/** The camera centre for a screen: the ship while playing, a slow orbit of the star on the title. */
export function cameraFor(state, screen, now) {
  if (screen === 'title') {
    const a = now * 0.04;
    return { x: Math.cos(a) * 520, y: Math.sin(a) * 520 };
  }
  const half = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return {
    x: clamp(state.ship.x, -WORLD.half + half.x, WORLD.half - half.x),
    y: clamp(state.ship.y, -WORLD.half + half.y, WORLD.half - half.y),
  };
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function toScreen(cam, x, y) {
    return { x: x - cam.x + VIEW.width / 2, y: y - cam.y + VIEW.height / 2 };
  }

  /** Whether a point is covered by a HUD panel (minimap or log): labels skip it. */
  function hudCovered(x, y) {
    if (x >= 1076 && x <= 1264 && y >= 32 && y <= 266) return true;
    if (x >= 996 && x <= 1264 && y >= 268 && y <= 520) return true;
    return false;
  }

  function drawStarfield(state, cam, now) {
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const n of state.nebulae) {
      const s = toScreen(cam, n.x, n.y);
      if (s.x < -n.r || s.x > VIEW.width + n.r || s.y < -n.r || s.y > VIEW.height + n.r) continue;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, n.r);
      g.addColorStop(0, n.colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(s.x - n.r, s.y - n.r, n.r * 2, n.r * 2);
    }
    for (const star of state.stars) {
      const s = toScreen(cam, star.x, star.y);
      if (s.x < -4 || s.x > VIEW.width + 4 || s.y < -4 || s.y > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(now * 1.7 + star.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, star.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(cam) {
    const s = toScreen(cam, 0, 0);
    const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, WORLD.starRadius * 2.4);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(0.4, 'rgba(255,160,60,0.18)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(s.x - WORLD.starRadius * 2.4, s.y - WORLD.starRadius * 2.4, WORLD.starRadius * 4.8, WORLD.starRadius * 4.8);
    const body = ctx.createRadialGradient(s.x - 40, s.y - 40, 20, s.x, s.y, WORLD.starRadius);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.55, '#ffd76a');
    body.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(s.x, s.y, WORLD.starRadius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,216,0.9)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VERIDIA', s.x, s.y + WORLD.starRadius + 22);
  }

  function drawPlanet(planet, cam, now) {
    const at = planetPosition(planet, now);
    const s = toScreen(cam, at.x, at.y);
    if (s.x < -planet.radius - 90 || s.x > VIEW.width + planet.radius + 90 || s.y < -planet.radius - 90 || s.y > VIEW.height + planet.radius + 90) return;
    // Orbit ring.
    ctx.strokeStyle = 'rgba(160,180,220,0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y, planet.orbit, 0, TAU);
    ctx.stroke();
    // Light falls from the star: shade away from it.
    const toStar = Math.atan2(0 - at.y, 0 - at.x);
    const lx = s.x + Math.cos(toStar) * planet.radius * 0.35;
    const ly = s.y + Math.sin(toStar) * planet.radius * 0.35;
    const g = ctx.createRadialGradient(lx, ly, planet.radius * 0.1, s.x, s.y, planet.radius);
    g.addColorStop(0, planet.colour);
    g.addColorStop(1, planet.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, planet.radius, 0, TAU);
    ctx.fill();
    // Surface bands for the gas giant, a bright rim for the ice world.
    if (planet.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255,230,180,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, planet.radius * 1.5, planet.radius * 0.36, -0.35, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(122,82,34,0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, planet.radius * 0.62, 0.3, Math.PI - 0.4);
      ctx.stroke();
    }
    if (planet.kind === 'ice' || planet.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(200,230,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, planet.radius + 3, 0, TAU);
      ctx.stroke();
    }
    // Discovery ring and label.
    if (planet.discovered) {
      ctx.strokeStyle = 'rgba(120,220,160,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, planet.radius + 10, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.discovered ? '#cfe8ff' : 'rgba(207,232,255,0.55)';
    if (s.y - planet.radius - 12 > 8 && !hudCovered(s.x, s.y - planet.radius - 12)) ctx.fillText(planet.discovered ? planet.name : `${planet.name}  ?`, s.x, s.y - planet.radius - 12);
    if (planet.harvested && s.y + planet.radius + 18 < VIEW.height - 4 && !hudCovered(s.x, s.y + planet.radius + 18)) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText('HARVESTED', s.x, s.y + planet.radius + 18);
    }
  }

  function drawStationSite(site, cam) {
    const s = toScreen(cam, site.x, site.y);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, site.radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#1b2c44';
    ctx.beginPath();
    ctx.arc(s.x, s.y, site.radius * 0.55, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#cfe8ff';
    ctx.beginPath();
    ctx.moveTo(s.x - site.radius, s.y);
    ctx.lineTo(s.x + site.radius, s.y);
    ctx.moveTo(s.x, s.y - site.radius);
    ctx.lineTo(s.x, s.y + site.radius);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, TAU);
    ctx.fill();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe8ff';
    if (s.y - site.radius - 12 > 8 && !hudCovered(s.x, s.y - site.radius - 12)) ctx.fillText(site.name, s.x, s.y - site.radius - 12);
    if (s.y + site.radius + 18 < VIEW.height - 4 && !hudCovered(s.x, s.y + site.radius + 18)) {
      ctx.fillStyle = '#8fd0ff';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText('SELL  ·  REFUEL  ·  FILE CHART', s.x, s.y + site.radius + 18);
    }
  }

  function drawDerelictSite(site, cam, now) {
    const s = toScreen(cam, site.x, site.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.sin(now * 0.1) * 0.06 - 0.5);
    ctx.fillStyle = '#5a6068';
    ctx.fillRect(-34, -8, 68, 16);
    ctx.fillStyle = '#3a4048';
    ctx.fillRect(18, -14, 22, 10);
    ctx.fillRect(-44, -4, 12, 8);
    ctx.fillStyle = site.discovered ? '#ffd76a' : 'rgba(255,215,106,0.4)';
    ctx.beginPath();
    ctx.arc(28, -9, 3, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = site.discovered ? '#cfe8ff' : 'rgba(207,232,255,0.55)';
    if (s.y - site.radius - 12 > 8 && !hudCovered(s.x, s.y - site.radius - 12)) ctx.fillText(site.discovered ? site.name : `${site.name}  ?`, s.x, s.y - site.radius - 12);
  }

  function drawAnomalySite(site, cam, now) {
    const s = toScreen(cam, site.x, site.y);
    for (let i = 0; i < 3; i++) {
      const r = site.radius * (0.4 + i * 0.3) + Math.sin(now * 0.8 + i) * 4;
      ctx.strokeStyle = `rgba(190,140,255,${0.65 - i * 0.18})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, now * 0.4 + i, now * 0.4 + i + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5, 0, TAU);
    ctx.fill();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = site.discovered ? '#e8d8ff' : 'rgba(232,216,255,0.55)';
    if (s.y - site.radius - 12 > 8 && !hudCovered(s.x, s.y - site.radius - 12)) ctx.fillText(site.discovered ? site.name : `${site.name}  ?`, s.x, s.y - site.radius - 12);
  }

  function drawAsteroids(state, cam) {
    ctx.fillStyle = '#7d838d';
    ctx.strokeStyle = '#4a4f57';
    ctx.lineWidth = 1.5;
    for (const rock of state.asteroids) {
      const s = toScreen(cam, rock.x, rock.y);
      if (s.x < -40 || s.x > VIEW.width + 40 || s.y < -40 || s.y > VIEW.height + 40) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(rock.rot);
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const r = rock.r * (0.75 + ((i * 37) % 10) / 28);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state, cam, now) {
    const ship = state.ship;
    const s = toScreen(cam, ship.x, ship.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(now * 42) * 5 + Math.random() * 4;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, 'rgba(255,200,90,0.95)');
      flame.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-13 - flick, 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
    }
    if (ship.invuln <= 0 || Math.floor(now * 12) % 2 === 0) {
      ctx.fillStyle = '#e8eef7';
      ctx.strokeStyle = '#7d94b5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-8, -11);
      ctx.lineTo(-14, -5);
      ctx.lineTo(-14, 5);
      ctx.lineTo(-8, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a8fd0';
      ctx.beginPath();
      ctx.arc(6, 0, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(-14, -8, 4, 3);
      ctx.fillRect(-14, 5, 4, 3);
    }
    ctx.restore();
    // Nav light.
    ctx.fillStyle = Math.floor(now * 2) % 2 === 0 ? '#ff5c5c' : '#5c1a1a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 14, 2.5, 0, TAU);
    ctx.fill();
    // Channel progress ring while scanning or docking.
    const channel = state.scan.progress > 0 ? { p: state.scan.progress, label: 'SCANNING' } : state.dock.progress > 0 ? { p: state.dock.progress, label: 'DOCKING' } : null;
    if (channel) {
      ctx.strokeStyle = 'rgba(143,208,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 30, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#8fd0ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 30, -Math.PI / 2, -Math.PI / 2 + channel.p * TAU);
      ctx.stroke();
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fd0ff';
      ctx.fillText(channel.label, s.x, s.y + 46);
    }
  }

  function drawParticles(state, cam) {
    for (const p of state.particles) {
      const s = toScreen(cam, p.x, p.y);
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPulses(state, cam) {
    for (const p of state.pulses) {
      const s = toScreen(cam, p.x, p.y);
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = a * 0.6;
      ctx.strokeStyle = '#8fd0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.r, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawNavTarget(state, cam) {
    if (!state.target) return;
    const s = toScreen(cam, state.target.x, state.target.y);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 12, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 18, s.y);
    ctx.lineTo(s.x - 8, s.y);
    ctx.moveTo(s.x + 8, s.y);
    ctx.lineTo(s.x + 18, s.y);
    ctx.moveTo(s.x, s.y - 18);
    ctx.lineTo(s.x, s.y - 8);
    ctx.moveTo(s.x, s.y + 8);
    ctx.lineTo(s.x, s.y + 18);
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, colour, label, text) {
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.fillRect(x - 8, y - 8, w + 16, h + 26);
    ctx.fillStyle = 'rgba(120,140,170,0.35)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(label, x, y - 12 + 0);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x + w, y + h - 3);
    ctx.textAlign = 'left';
  }

  function drawHud(state) {
    const ship = state.ship;
    const found = discoveryCount(state);
    // Top-left: ship status.
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('KESTREL  ·  SURVEY VESSEL', 16, 22);
    bar(16, 44, 220, 12, ship.fuel / SHIP.fuelMax, ship.fuel < 20 ? '#ff5c5c' : '#ffb347', 'FUEL', `${Math.round(ship.fuel)}%`);
    bar(16, 76, 220, 12, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#ff5c5c' : '#7ddc8a', 'HULL', `${Math.round(ship.hull)}%`);
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`◈ ${state.credits} credits`, 16, 112);
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(`Cargo — Ore ${state.cargo.ore} · Ice ${state.cargo.ice} · Data ${state.cargo.data}`, 16, 132);
    // Top-centre: the objective.
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    const objective = found >= SURVEY_GOAL
      ? `SURVEY ${found}/${SURVEY_GOAL} — RETURN TO WAYFARER STATION AND FILE THE CHART`
      : `SURVEY ${found}/${SURVEY_GOAL} — SCAN EVERY WORLD, THEN FILE THE CHART AT WAYFARER STATION`;
    ctx.fillText(objective, VIEW.width / 2, 24);
    ctx.textAlign = 'left';
    drawMinimap(state);
    drawLog(state);
    drawHint(state);
  }

  function drawMinimap(state) {
    const size = 180;
    const x0 = VIEW.width - size - 16;
    const y0 = 40;
    const scale = size / (WORLD.half * 2);
    const mx = (x) => x0 + (x + WORLD.half) * scale;
    const my = (y) => y0 + (y + WORLD.half) * scale;
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.fillRect(x0 - 8, y0 - 8, size + 16, size + 16);
    ctx.strokeStyle = 'rgba(160,180,220,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, size, size);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(mx(0), my(0), 4, 0, TAU);
    ctx.fill();
    for (const b of allBodies(state)) {
      ctx.fillStyle = b.discovered ? b.colour ?? '#cfe8ff' : 'rgba(160,180,220,0.45)';
      ctx.beginPath();
      ctx.arc(mx(b.x), my(b.y), b.kind === 'station' ? 4 : 3, 0, TAU);
      ctx.fill();
    }
    for (const rock of state.asteroids) {
      ctx.fillStyle = 'rgba(125,131,141,0.5)';
      ctx.fillRect(mx(rock.x) - 1, my(rock.y) - 1, 2, 2);
    }
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(mx(ship.x), my(ship.y));
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('VERIDIA REACH', x0, y0 + size + 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`T+ ${clockOf(state.time)}`, x0, y0 + size + 38);
  }

  function drawLog(state) {
    const w = 268;
    const h = 252;
    const x0 = VIEW.width - w - 16;
    const y0 = 268;
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = 'rgba(160,180,220,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y0, w, h);
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText('DISCOVERY LOG', x0 + 10, y0 + 18);
    const entries = state.log.slice(-6);
    ctx.font = '12px system-ui, sans-serif';
    let y = y0 + 38;
    for (const e of entries) {
      const colour = e.kind === 'find' ? '#ffd76a' : e.kind === 'warn' ? '#ff8a7a' : '#cfe8ff';
      ctx.fillStyle = colour;
      const line = `[${e.t}] ${e.text}`;
      const wrapped = wrapText(line, w - 20);
      for (const part of wrapped) {
        if (y > y0 + h - 8) break;
        ctx.fillText(part, x0 + 10, y);
        y += 15;
      }
      y += 3;
    }
  }

  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines.slice(0, 3);
  }

  function drawHint(state) {
    const ship = state.ship;
    let hint = 'W thrust · S brake · A/D steer · Click a world to set course · SPACE scan · E dock';
    let best = null;
    let bestD = Infinity;
    for (const b of allBodies(state)) {
      const d = Math.hypot(b.x - ship.x, b.y - ship.y) - b.radius;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best && bestD < SCAN.range && best.kind !== 'station' && !best.discovered) hint = `SPACE — Scan ${best.name}  ·  hold still, keep in range`;
    else if (best && bestD < DOCK.range && best.kind === 'station') hint = `E — Dock at Wayfarer Station: sell cargo, refuel ${STATION.refuelCost} cr${discoveryCount(state) >= SURVEY_GOAL ? ', FILE THE CHART' : ''}`;
    else if (best && bestD < DOCK.range && best.kind === 'gas') hint = 'E — Scoop fuel from Kargath’s clouds';
    else if (best && bestD < DOCK.range && !best.harvested && best.yield && Object.keys(best.yield).length > 0) hint = `E — Dock & harvest ${best.name}`;
    else if (best && bestD < SCOOP.range && best.kind === 'gas') hint = 'Closer to Kargath to scoop fuel — hold E in the clouds';
    ctx.font = '600 14px system-ui, sans-serif';
    const w = ctx.measureText(hint).width + 28;
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.fillRect((VIEW.width - w) / 2, VIEW.height - 40, w, 28);
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 21);
    ctx.textAlign = 'left';
  }

  function overlay(dim = 0.55) {
    ctx.fillStyle = `rgba(2,4,12,${dim})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(state, best, muted) {
    overlay(0.45);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px system-ui, sans-serif';
    ctx.fillText('STARWARD', VIEW.width / 2, 190);
    ctx.fillStyle = '#8fd0ff';
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText('A SURVEY OF THE VERIDIA REACH', VIEW.width / 2, 232);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('You are the surveyor of the Kestrel. Ten worlds and wonders wait out there —', VIEW.width / 2, 292);
    ctx.fillText('scan them all, harvest what they offer, mind your fuel, and bring the chart home.', VIEW.width / 2, 316);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('ENTER — LAUNCH THE SURVEY', VIEW.width / 2, 392);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('W thrust · S brake · A / D steer · Click a world to set course · SPACE scan · E dock & harvest', VIEW.width / 2, 448);
    ctx.fillText('Dock at Wayfarer Station to sell cargo and refuel · Skim Kargath to scoop fuel · P pause · M mute', VIEW.width / 2, 472);
    if (best > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(`Best survey score: ${best}`, VIEW.width / 2, 520);
    }
    ctx.fillStyle = 'rgba(207,232,255,0.6)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(muted ? 'Sound: muted (M)' : 'Sound: on (M)', VIEW.width / 2, 560);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    overlay(0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 330);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('P — resume · R — restart the survey', VIEW.width / 2, 372);
    ctx.textAlign = 'left';
  }

  function drawEnd(state, won, best) {
    overlay(0.62);
    ctx.textAlign = 'center';
    if (won) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 56px system-ui, sans-serif';
      ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 220);
      ctx.fillStyle = '#cfe8ff';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('The Veridia Reach is mapped. The chart is filed at Wayfarer Station.', VIEW.width / 2, 262);
      const score = finalScore(state);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Discoveries  ${discoveryCount(state)}/${SURVEY_GOAL}      Time  ${clockOf(state.time)}      Credits  ${state.credits}`, VIEW.width / 2, 330);
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText(`SCORE  ${score}`, VIEW.width / 2, 378);
      if (score >= best && best > 0) {
        ctx.fillStyle = '#7ddc8a';
        ctx.font = '600 16px system-ui, sans-serif';
        ctx.fillText('A new best survey!', VIEW.width / 2, 412);
      }
    } else {
      ctx.fillStyle = '#ff8a7a';
      ctx.font = '700 56px system-ui, sans-serif';
      ctx.fillText(state.loseReason === 'stranded' ? 'ADRIFT' : 'THE KESTREL IS LOST', VIEW.width / 2, 220);
      ctx.fillStyle = '#cfe8ff';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(state.loseReason === 'stranded'
        ? 'Fuel dry, adrift between the stars. The survey ends here.'
        : 'The hull gave out in the dark. The survey ends here.', VIEW.width / 2, 262);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`Discoveries  ${discoveryCount(state)}/${SURVEY_GOAL}      Time  ${clockOf(state.time)}`, VIEW.width / 2, 330);
    }
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('R — survey again · ENTER — back to title', VIEW.width / 2, 470);
    ctx.textAlign = 'left';
  }

  /** Paint one frame. `screen` is 'title' | 'play' | 'paused' | 'won' | 'lost'. */
  function draw(state, screen, best, muted, now) {
    const cam = cameraFor(state, screen, now);
    drawStarfield(state, cam, now);
    drawStar(cam);
    for (const p of state.planets) drawPlanet(p, cam, state.time);
    for (const site of state.sites) {
      if (site.kind === 'station') drawStationSite(site, cam);
      else if (site.kind === 'derelict') drawDerelictSite(site, cam, now);
      else drawAnomalySite(site, cam, now);
    }
    drawAsteroids(state, cam);
    drawPulses(state, cam);
    drawParticles(state, cam);
    if (screen !== 'title') drawShip(state, cam, now);
    drawNavTarget(state, cam);
    if (screen === 'play' || screen === 'paused' || screen === 'won' || screen === 'lost') drawHud(state);
    if (screen === 'title') drawTitle(state, best, muted);
    else if (screen === 'paused') drawPaused();
    else if (screen === 'won') drawEnd(state, true, best);
    else if (screen === 'lost') drawEnd(state, false, best);
  }

  return { draw, cameraFor, toScreen };
}
