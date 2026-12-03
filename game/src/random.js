// A tiny seeded random source: the same seed always deals the same racks,
// so screenshot scenes and self-tests are reproducible run after run.

/** Make a mulberry32 generator from a numeric seed. */
export function makeRandom(seed) {
  let a = (seed >>> 0) || 1;
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A whole number in [0, bound). */
    int(bound) {
      return Math.floor(next() * bound);
    },
    /** One item of an array, chosen at random. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
  };
}

/** Read a numeric seed from the page address (?seed=7), defaulting to 1. */
export function seedFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed'));
    return Number.isInteger(seed) && seed > 0 ? seed : 1;
  } catch {
    return 1;
  }
}
