// Seeded randomness for made-up data: the same seed always gives the same project.

// mulberry32: small, fast, seeded
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function helpers(r) {
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return {
    r,
    chance: (p) => r() < p,
    jit: (x, spread) => x * (1 - spread + 2 * spread * r()),
    int: (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)),
    pick: (xs) => xs[Math.floor(r() * xs.length)],
    // one key of { key: weight }, in proportion to the weights
    weighted(weights) {
      const entries = Object.entries(weights);
      let x = r() * entries.reduce((s, [, w]) => s + w, 0);
      for (const [k, w] of entries) if ((x -= w) < 0) return k;
      return entries.at(-1)[0];
    },
    // skewed like real durations: mostly near the mean, a long tail above it
    logn: (mean, sigma = 0.5) => mean * Math.exp(sigma * normal() - (sigma * sigma) / 2),
    id: (prefix, n = 12) => prefix + Array.from({ length: n }, () => BASE62[Math.floor(r() * 62)]).join(''),
  };
}

export const round1 = (x) => Math.round(x * 10) / 10;
export const round2 = (x) => Math.round(x * 100) / 100;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
