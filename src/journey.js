// Where we are and what time it is. Pure functions, so they are easy to test.
export const REGION = 5400; // metres per region, about 3.5 minutes at cruise
export const BLEND = 500;
export const CYCLE = 600; // seconds from dusk to night and back

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mod = (x, m) => ((x % m) + m) % m;

// 0 on the coast, 1 in the desert. A drive starts on the coast.
export function regionMix(s) {
  if (s < REGION / 2) return 0;
  const u = mod(s - REGION + BLEND / 2, REGION * 2);
  return smooth(0, BLEND, u) * (1 - smooth(REGION, REGION + BLEND, u));
}

// 1 while crossing the long bridge, once in every coast stretch.
export function bridgeness(s) {
  const u = mod(s, REGION * 2);
  return smooth(1700, 1850, u) * (1 - smooth(2550, 2700, u));
}

// 0 at golden pink dusk, 1 at deep neon night.
export const nightness = (seconds) => 0.5 - 0.5 * Math.cos((seconds / CYCLE) * Math.PI * 2);

// Repeatable pseudo-random number in [0, 1) for a road sample and a purpose.
export function hash(i, salt = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(salt + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
