// The shape of the land either side of the road, blended between regions.
import { STEP } from './road.js';
import { ROAD_HALF } from './drive.js';
import { regionMix, bridgeness } from './journey.js';

export const SEA = -16;
export const OFFSETS = [ROAD_HALF + 0.6, 8.5, 13, 25, 70];

const mix = (a, b, t) => a + (b - a) * t;

// Heights at each of OFFSETS for one side of road sample i. side: +1 right (ocean), -1 left (cliffs).
export function crossSection(i, side, roadY, floorY) {
  const s = i * STEP;
  const n = 0.5 + 0.3 * Math.sin(i * 0.11) + 0.2 * Math.sin(i * 0.037 + 2);
  const coast = side > 0
    ? [roadY, roadY - 1.8, Math.max(roadY - 10, SEA + 1.5), SEA + 0.5, SEA - 3]
    : [roadY, roadY + 0.6 + n * 1.5, roadY + 5 + n * 6, roadY + 10 + n * 9, roadY + 7 + n * 6];
  const desert = [roadY, roadY - 0.15, roadY - 0.2, roadY - 0.3 + n * 0.4, floorY];
  const d = regionMix(s);
  const b = bridgeness(s);
  return coast.map((c, k) => (k ? mix(mix(c, SEA - 3, b), desert[k], d) : roadY));
}

export function groundAt(i, offset, roadY, floorY) {
  const heights = crossSection(i, Math.sign(offset), roadY, floorY);
  const x = Math.abs(offset);
  for (let k = 1; k < OFFSETS.length; k++) {
    if (x <= OFFSETS[k]) {
      const t = Math.max(0, (x - OFFSETS[k - 1]) / (OFFSETS[k] - OFFSETS[k - 1]));
      return mix(heights[k - 1], heights[k], t);
    }
  }
  return heights[heights.length - 1];
}
