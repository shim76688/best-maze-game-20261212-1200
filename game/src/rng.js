// rng.js — a tiny seeded random source so every chart is reproducible.
// The same seed always draws the same maze, which keeps screenshots and
// shared "try seed 7" challenges honest.

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  // xorshift32: fast, decent spread, no dependencies.
  function nextUint() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state;
  }
  return {
    next() { return nextUint() / 4294967296; },
    intBelow(n) { return Math.floor((nextUint() / 4294967296) * n); },
    pick(list) { return list[this.intBelow(list.length)]; },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = this.intBelow(i + 1);
        const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
      }
      return out;
    },
  };
}

export function seedFromText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
