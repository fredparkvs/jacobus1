import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Road, STEP, AHEAD, BEHIND, headingAt, heightAt } from '../src/road.js';

test('bends are long and sweeping, hills are gentle', () => {
  for (let s = 0; s < 100_000; s += STEP) {
    const curvature = Math.abs(headingAt(s + STEP) - headingAt(s)) / STEP;
    assert.ok(curvature < 1 / 80, `bend too tight at ${s}`);
    assert.ok(Math.abs(heightAt(s + STEP) - heightAt(s)) / STEP < 0.09, `hill too steep at ${s}`);
    assert.ok(Math.abs(headingAt(s)) < 1, 'road never turns back on itself');
  }
});

test('30 minutes of driving keeps memory flat and the road continuous', () => {
  const road = new Road();
  let previous = road.at(0);
  for (let s = 0; s < 42 * 60 * 30; s += 0.7) {
    road.ensure(s);
    assert.ok(road.samples.length <= AHEAD + BEHIND + 2);
    const p = road.at(s);
    assert.ok(Math.hypot(p.x - previous.x, p.z - previous.z) < 1, `seam at ${s}`);
    previous = p;
  }
});
