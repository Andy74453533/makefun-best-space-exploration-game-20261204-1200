// Synthesised sound effects, made with Web Audio at run time: no audio files,
// no network, nothing to load. Created lazily on the first user gesture so the
// browser's autoplay rules stay happy.
let ctx = null;
let muted = false;
let thrustNode = null;

function audio() {
  if (ctx === null) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, seconds, type, gain, slideTo = null, delay = 0) {
  const ac = audio();
  if (ac === null || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

/** One named cue from the world: 'scan' | 'collect' | 'sell' | 'hit' | 'alarm' | 'scoop' | 'win' | 'lose'. */
export function playCue(name) {
  if (muted) return;
  switch (name) {
    case 'scan':
      tone(880, 0.5, 'sine', 0.16, 1760);
      tone(1320, 0.4, 'sine', 0.08, 1760, 0.08);
      break;
    case 'collect':
      tone(523, 0.12, 'triangle', 0.16);
      tone(659, 0.12, 'triangle', 0.16, null, 0.09);
      tone(784, 0.22, 'triangle', 0.18, null, 0.18);
      break;
    case 'sell':
      tone(392, 0.12, 'square', 0.07);
      tone(523, 0.2, 'square', 0.07, null, 0.1);
      break;
    case 'hit':
      tone(160, 0.3, 'sawtooth', 0.2, 55);
      break;
    case 'alarm':
      tone(660, 0.14, 'square', 0.09);
      tone(660, 0.14, 'square', 0.09, null, 0.2);
      break;
    case 'scoop':
      tone(300, 0.25, 'sine', 0.06, 520);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.16, null, i * 0.14));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.1, null, i * 0.18));
      break;
    default:
      break;
  }
}

/** A soft engine hum while the drive burns; call every frame with the thrust state. */
export function setThrustHum(on) {
  const ac = audio();
  if (ac === null) return;
  if (on && !muted) {
    if (thrustNode === null) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      g.gain.value = 0.035;
      osc.connect(g).connect(ac.destination);
      osc.start();
      thrustNode = { osc, g };
    }
  } else if (thrustNode !== null) {
    const node = thrustNode;
    thrustNode = null;
    node.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05);
    window.setTimeout(() => {
      try { node.osc.stop(); } catch { /* already stopped */ }
    }, 300);
  }
}

export function toggleMute() {
  muted = !muted;
  if (muted) setThrustHum(false);
  return muted;
}

export function isMuted() {
  return muted;
}
