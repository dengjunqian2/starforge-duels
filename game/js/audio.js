// WebAudio-synthesised sound: zero audio files, everything is
// oscillators and filtered noise shaped into game feedback.
let ctx = null;
let master = null;
let musicNodes = null;
let settings = { volume: 0.7, music: true, sound: true };

export function setAudioSettings(next) {
  settings = { ...settings, ...next };
  if (master) master.gain.value = settings.volume * 0.9;
  if (!settings.music) stopMusic();
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = settings.volume * 0.9;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!settings.sound) return;
  const ac = ensureContext();
  if (!ac) return;
  const start = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, slideTo), start + dur,
    );
  }
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain || 0.15, start + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(env);
  env.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noise(dur, gain, filterFreq, delay) {
  if (!settings.sound) return;
  const ac = ensureContext();
  if (!ac) return;
  const start = ac.currentTime + (delay || 0);
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 1200;
  const env = ac.createGain();
  env.gain.setValueAtTime(gain || 0.12, start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(env);
  env.connect(master);
  src.start(start);
}

export const sfx = {
  click() {
    tone(660, 0.07, 'triangle', 0.08, 520);
  },
  hover() {
    tone(880, 0.04, 'sine', 0.03);
  },
  draw() {
    noise(0.12, 0.06, 2400);
    tone(520, 0.1, 'triangle', 0.05, 760);
  },
  play() {
    tone(220, 0.16, 'triangle', 0.14, 330);
    noise(0.1, 0.08, 900);
  },
  summon() {
    tone(180, 0.25, 'sawtooth', 0.06, 360);
    tone(360, 0.2, 'triangle', 0.1, 540, 0.05);
  },
  spell() {
    tone(900, 0.3, 'sine', 0.1, 300);
    noise(0.25, 0.05, 3000);
  },
  attack() {
    noise(0.14, 0.16, 700);
    tone(140, 0.16, 'square', 0.08, 70);
  },
  hurt() {
    tone(300, 0.14, 'sawtooth', 0.08, 160);
  },
  death() {
    tone(420, 0.35, 'triangle', 0.1, 60);
    noise(0.3, 0.07, 500);
  },
  shield() {
    tone(1200, 0.18, 'sine', 0.1, 1800);
    tone(1800, 0.12, 'sine', 0.06, 2400, 0.04);
  },
  heal() {
    tone(523, 0.22, 'sine', 0.09);
    tone(659, 0.22, 'sine', 0.09, null, 0.09);
    tone(784, 0.3, 'sine', 0.09, null, 0.18);
  },
  coin() {
    tone(988, 0.1, 'square', 0.05);
    tone(1319, 0.22, 'square', 0.05, null, 0.08);
  },
  turn() {
    tone(392, 0.14, 'triangle', 0.09);
    tone(587, 0.2, 'triangle', 0.09, null, 0.1);
  },
  error() {
    tone(180, 0.18, 'square', 0.07, 140);
  },
  victory() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((freq, i) => {
      tone(freq, 0.32, 'triangle', 0.12, null, i * 0.14);
    });
  },
  defeat() {
    const notes = [392, 370, 349, 311];
    notes.forEach((freq, i) => {
      tone(freq, 0.4, 'triangle', 0.1, null, i * 0.2);
    });
  },
  achievement() {
    tone(784, 0.16, 'sine', 0.1);
    tone(988, 0.16, 'sine', 0.1, null, 0.1);
    tone(1175, 0.3, 'sine', 0.1, null, 0.2);
  },
  freeze() {
    tone(1600, 0.25, 'sine', 0.07, 900);
    noise(0.2, 0.04, 5000);
  },
  weapon() {
    noise(0.1, 0.1, 4000);
    tone(740, 0.14, 'square', 0.05, 980);
  },
};

// Slow ambient pad: two detuned triangles through a lowpass, with a
// gentle LFO. Starts only after a user gesture (browser policy).
export function startMusic() {
  if (!settings.music || musicNodes) return;
  const ac = ensureContext();
  if (!ac) return;
  const gain = ac.createGain();
  gain.gain.value = 0.035;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 640;
  const oscA = ac.createOscillator();
  oscA.type = 'triangle';
  oscA.frequency.value = 130.81;
  const oscB = ac.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.value = 196.0;
  const oscC = ac.createOscillator();
  oscC.type = 'sine';
  oscC.frequency.value = 261.63;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  oscA.connect(filter);
  oscB.connect(filter);
  oscC.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  oscA.start();
  oscB.start();
  oscC.start();
  lfo.start();
  musicNodes = { gain, oscA, oscB, oscC, lfo };
}

export function stopMusic() {
  if (!musicNodes || !ctx) return;
  const nodes = musicNodes;
  musicNodes = null;
  nodes.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
  setTimeout(() => {
    try {
      nodes.oscA.stop();
      nodes.oscB.stop();
      nodes.oscC.stop();
      nodes.lfo.stop();
    } catch (err) {
      // already stopped
    }
  }, 500);
}

export function unlockAudio() {
  ensureContext();
  if (settings.music) startMusic();
}
