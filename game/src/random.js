// Starlight Salvage — a small seeded random generator.
// One seed always builds the same belt, so a screenshot scene can be replayed exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number between min (inclusive) and max (exclusive). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry from a list. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** An angle in radians, 0 to 2 PI. */
export function angle(random) {
  return random() * Math.PI * 2;
}
