/**
 * Tiny Web Audio synth: ratchet clicks, hollow plastic knocks and a stamp thud.
 * Sound is off until the player opts in. Nothing is downloaded.
 */

const KEY = "inkspin:sound";
let ctx: AudioContext | null = null;
let enabled = false;
const listeners = new Set<() => void>();

export function soundEnabled(): boolean {
  return enabled;
}

export function subscribeSound(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function loadSoundPreference() {
  try {
    enabled = localStorage.getItem(KEY) === "1";
  } catch {
    enabled = false;
  }
  for (const l of listeners) l();
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
  if (on) void audio()?.resume();
  for (const l of listeners) l();
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noise(ac: AudioContext, seconds: number): AudioBufferSourceNode {
  const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1; // audio texture only
  const src = ac.createBufferSource();
  src.buffer = buf;
  return src;
}

function env(ac: AudioContext, peak: number, attack: number, decay: number): GainNode {
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(ac.destination);
  return g;
}

/** Ratchet click. */
export function playClick() {
  const ac = audio();
  if (!ac) return;
  const n = noise(ac, 0.03);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 2600;
  f.Q.value = 2.5;
  n.connect(f).connect(env(ac, 0.16, 0.001, 0.025));
  n.start();
}

/** Hollow plastic impact. `strength` 0–1. */
export function playKnock(strength = 1) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(210, t + 0.07);
  o.connect(env(ac, 0.22 * strength, 0.002, 0.09));
  o.start(t);
  o.stop(t + 0.14);
  const n = noise(ac, 0.04);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1100;
  f.Q.value = 1.2;
  n.connect(f).connect(env(ac, 0.1 * strength, 0.001, 0.03));
  n.start();
}

/** Stamp thud. */
export function playStamp() {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
  o.connect(env(ac, 0.5, 0.004, 0.2));
  o.start(t);
  o.stop(t + 0.28);
  const n = noise(ac, 0.09);
  const f = ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 900;
  n.connect(f).connect(env(ac, 0.18, 0.002, 0.08));
  n.start();
}

/** A bright chime for a revealed prize: more notes for rarer tiers. tier 0 common … 3 legendary. */
export function playWin(tier: number) {
  const ac = audio();
  if (!ac) return;
  const scales = [[660], [660, 880], [587, 784, 988], [523, 659, 784, 1047, 1319]];
  const notes = scales[Math.max(0, Math.min(3, tier))];
  notes.forEach((freq, i) => {
    const t = ac.currentTime + i * 0.09;
    for (const [type, mult, peak] of [["triangle", 1, 0.16], ["sine", 2, 0.05]] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq * mult, t);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + tier * 0.15);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.8 + tier * 0.15);
    }
  });
}

/** Short rising whoosh when the reels start. */
export function playWhoosh() {
  const ac = audio();
  if (!ac) return;
  const n = noise(ac, 0.5);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.4;
  const t = ac.currentTime;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
  n.connect(f).connect(env(ac, 0.12, 0.05, 0.4));
  n.start();
}
