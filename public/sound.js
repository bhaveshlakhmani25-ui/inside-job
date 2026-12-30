// The voices are Kokoro recordings (tools/voices.py). The office noises are made in the browser as they play.
let ctx;
let out;
let on = localStorage.getItem('sound') !== 'off';
let clips;
let speaking;
/** Every recorded line: name -> [start, length, words]. */
export const lines = fetch('/voices.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

/** Browsers allow sound only after a click, so this is called from one. Resolves when the voices are loaded. */
export async function wake() {
  if (!on) return;
  if (!ctx) {
    ctx = new AudioContext();
    const limit = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(limit).connect(ctx.destination);
    clips = fetch('/voices.mp3').then((r) => r.arrayBuffer()).then((data) => ctx.decodeAudioData(data)).then((b) => (clips.ready = b)).catch(() => {});
  }
  ctx.resume();
  await clips;
}
export const isOn = () => on;
export function toggle() {
  on = !on;
  localStorage.setItem('sound', on ? 'on' : 'off');
  if (on) wake(); else ctx?.suspend();
  return on;
}
const ready = () => on && ctx?.state === 'running' && !document.hidden;

function envelope(at, dur, gain, attack = 0.005) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.connect(out);
  return g;
}
function filter(type, freq, q, next) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  f.connect(next);
  return f;
}
function tone(freq, dur, { wave = 'sine', gain = 0.2, delay = 0, to = freq, cut } = {}) {
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  const env = envelope(at, dur, gain);
  osc.connect(cut ? filter('lowpass', cut, 1, env) : env);
  osc.start(at); osc.stop(at + dur);
}
let hiss;
function noise(dur, { type = 'bandpass', freq = 1500, q = 1, gain = 0.2, delay = 0, to = freq, attack } = {}) {
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const at = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = hiss; src.loop = true;
  const f = filter(type, freq, q, envelope(at, dur, gain, attack));
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  src.connect(f);
  src.start(at, Math.random() * 0.5); src.stop(at + dur);
}

const EFFECTS = {
  step: () => noise(0.07, { type: 'lowpass', freq: 380, gain: 0.35 }),
  roll: () => tone(74, 0.2, { wave: 'sawtooth', gain: 0.05, cut: 260, to: 82 }),
  paper: () => { noise(0.12, { freq: 3800, to: 5600, gain: 0.16, attack: 0.03 }); noise(0.1, { freq: 5200, gain: 0.1, delay: 0.1 }); },
  drawer: () => { noise(0.3, { freq: 420, to: 760, q: 2, gain: 0.3, attack: 0.1 }); tone(150, 0.12, { gain: 0.3, delay: 0.28, to: 90 }); },
  think: () => noise(0.025, { freq: 2600 + Math.random() * 900, q: 4, gain: 0.12 }),
  stamp: () => { tone(120, 0.22, { gain: 0.7, to: 45 }); noise(0.08, { type: 'lowpass', freq: 900, gain: 0.5 }); },
  token: () => { tone(880, 0.09, { wave: 'triangle', gain: 0.2 }); tone(1320, 0.18, { wave: 'triangle', gain: 0.2, delay: 0.09 }); },
  vault: () => { for (let i = 0; i < 6; i++) noise(0.03, { freq: 2200, q: 6, gain: 0.25, delay: i * 0.06 }); tone(60, 0.7, { wave: 'sawtooth', gain: 0.22, cut: 240, delay: 0.38, to: 92 }); },
  slam: () => { for (const [f, g] of [[196, 0.3], [311, 0.22], [527, 0.16], [842, 0.1]]) tone(f, 0.9, { gain: g, to: f * 0.985 }); noise(0.12, { freq: 1800, gain: 0.5 }); tone(70, 0.3, { gain: 0.6, to: 40 }); },
  alarm: () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 494 : 659, 0.15, { wave: 'square', gain: 0.07, delay: 0.3 + i * 0.16, cut: 1800 }); },
  cash: () => { for (let i = 0; i < 5; i++) noise(0.05, { freq: 4300, gain: 0.16, delay: i * 0.07 }); tone(1568, 0.4, { gain: 0.16, delay: 0.36 }); tone(2093, 0.6, { gain: 0.14, delay: 0.44 }); },
  no: () => { tone(220, 0.14, { wave: 'square', gain: 0.1, cut: 900 }); tone(165, 0.24, { wave: 'square', gain: 0.1, cut: 900, delay: 0.15 }); },
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { wave: 'triangle', gain: 0.18, delay: i * 0.09 })),
  sulk: () => [330, 294, 247].forEach((f, i) => tone(f, 0.28, { wave: 'triangle', gain: 0.16, delay: i * 0.18, to: f * 0.94 })),
};
export function play(name) {
  if (ready()) EFFECTS[name]();
}

/** Says a recorded line. Returns its length in milliseconds, whether or not sound is on. */
export async function say(name) {
  const [start, length] = (await lines)[name] ?? [0, 0];
  if (length && ready() && clips?.ready) {
    hush();
    const voice = ctx.createGain();
    voice.gain.value = 1.9;
    speaking = ctx.createBufferSource();
    speaking.buffer = clips.ready;
    speaking.connect(voice).connect(out);
    speaking.start(0, start, length + 0.05);
  }
  return length * 1000;
}
export function hush() {
  speaking?.stop();
  speaking = undefined;
}
