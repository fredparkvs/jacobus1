import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionMix, bridgeness, nightness, hash, REGION, CYCLE } from '../src/journey.js';
import { crossSection, groundAt, OFFSETS, SEA } from '../src/terrain.js';
import { STEP } from '../src/road.js';

test('a drive starts on the coast at dusk, then alternates', () => {
  assert.equal(regionMix(0), 0);
  assert.equal(regionMix(REGION * 0.5), 0);
  assert.equal(regionMix(REGION * 1.5), 1);
  assert.equal(regionMix(REGION * 2.5), 0);
  assert.equal(regionMix(REGION * 3.5), 1);
  assert.equal(nightness(0), 0);
  assert.ok(Math.abs(nightness(CYCLE / 2) - 1) < 1e-9);
});

test('regions, bridge and terrain never jump', () => {
  for (let s = 0; s < REGION * 5; s += STEP) {
    assert.ok(Math.abs(regionMix(s + STEP) - regionMix(s)) < 0.02, `region jump at ${s}`);
    assert.ok(Math.abs(bridgeness(s + STEP) - bridgeness(s)) < 0.05, `bridge jump at ${s}`);
  }
  for (let i = 1; i < (REGION * 4) / STEP; i++) {
    for (const side of [-1, 1]) {
      const a = crossSection(i, side, 0, -3);
      const b = crossSection(i + 1, side, 0, -3);
      a.forEach((h, k) => assert.ok(Math.abs(h - b[k]) < 1.6, `land jump at sample ${i}, column ${k}`));
    }
  }
});

test('land meets the road, the ocean is on the right and repeats exactly', () => {
  for (const s of [0, 2000, REGION * 1.5]) {
    const i = s / STEP;
    assert.equal(groundAt(i, OFFSETS[0], 3, -5), 3);
    assert.equal(groundAt(i, -OFFSETS[0], 3, -5), 3);
  }
  assert.ok(groundAt(100, 70, 0, -5) < SEA);
  assert.ok(groundAt(100, -25, 0, -5) > 5);
  assert.equal(hash(1234, 5), hash(1234, 5));
  assert.ok(hash(-7, 2) >= 0 && hash(-7, 2) < 1);
});
