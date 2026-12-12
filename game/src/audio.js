// audio.js — every sound is a few WebAudio oscillators; no files, no network.
// Short nautical blips: a soft tick for steps, a chime for star shards, a
// clunk for the brass gate, a descending swirl for whirlpools.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) context = new Ctor();
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, delay, length, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(volume || 0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    step() { tone(220, 0, 0.05, 'triangle', 0.025); },
    bump() { tone(96, 0, 0.09, 'square', 0.035, 70); },
    shard() { tone(880, 0, 0.14, 'sine', 0.07); tone(1318, 0.07, 0.18, 'sine', 0.06); },
    key() { tone(659, 0, 0.12, 'triangle', 0.08); tone(988, 0.09, 0.2, 'triangle', 0.08); },
    gate() { tone(147, 0, 0.22, 'square', 0.05, 98); tone(523, 0.16, 0.16, 'triangle', 0.06); },
    locked() { tone(185, 0, 0.1, 'square', 0.04); tone(185, 0.13, 0.1, 'square', 0.04); },
    whirlpool() { tone(520, 0, 0.42, 'sine', 0.08, 130); },
    sentinel() { tone(392, 0, 0.16, 'sawtooth', 0.05, 196); tone(196, 0.14, 0.24, 'sawtooth', 0.05, 131); },
    sonar() { tone(1175, 0, 0.5, 'sine', 0.06, 1175); tone(1175, 0.55, 0.35, 'sine', 0.035); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.08)); },
  };
}
