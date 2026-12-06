type Volumes = { music: number; sfx: number; muted: boolean };

let readSettings: () => Volumes = () => ({ music: 0.35, sfx: 0.6, muted: false });

export function bindSettings(reader: () => Volumes) {
  readSettings = reader;
}

let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicTimer = 0;
let musicOn = false;

const SCALE = [220, 247, 294, 330, 370, 440];

function context() {
  if (!ctx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctx();
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain.connect(ctx.destination);
    sfxGain.connect(ctx.destination);
  }
  apply();
  return ctx;
}

export function apply() {
  const settings = readSettings();
  const mute = settings.muted ? 0 : 1;
  if (musicGain) musicGain.gain.value = settings.music * mute;
  if (sfxGain) sfxGain.gain.value = settings.sfx * mute;
}

export function unlock() {
  const audio = context();
  if (audio.state === "suspended") void audio.resume();
}

function tone(freq: number, duration: number, type: OscillatorType, gain: number, when = 0) {
  if (!ctx || !sfxGain) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + when);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + duration);
  osc.connect(amp);
  amp.connect(sfxGain);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + duration + 0.02);
}

export function blip() {
  unlock();
  tone(520, 0.06, "square", 0.05);
}

export function foot() {
  if (!ctx) return;
  tone(90 + Math.random() * 30, 0.05, "triangle", 0.04);
}

export function complete() {
  unlock();
  tone(392, 0.12, "triangle", 0.07);
  tone(523, 0.18, "triangle", 0.07, 0.1);
  tone(659, 0.28, "triangle", 0.06, 0.22);
}

function loop() {
  if (!ctx || !musicGain || !musicOn) return;
  const step = 0.55;
  const base = SCALE[Math.floor(Math.random() * SCALE.length)];
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.value = base / 2;
  amp.gain.setValueAtTime(0.0001, ctx.currentTime);
  amp.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.08);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + step * 2);
  osc.connect(amp);
  amp.connect(musicGain);
  osc.start();
  osc.stop(ctx.currentTime + step * 2);
  musicTimer = window.setTimeout(loop, step * 1000);
}

export function startMusic() {
  unlock();
  if (musicOn) return;
  musicOn = true;
  loop();
}

export function stopMusic() {
  musicOn = false;
  window.clearTimeout(musicTimer);
}
