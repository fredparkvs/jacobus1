import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quality, LEVELS } from '../src/quality.js';

const feed = (q, dt, seconds) => {
  for (let t = 0; t < seconds; t += dt) q.frame(dt);
};

test('slow frames step quality down to the floor and it stays there', () => {
  const q = new Quality(() => {});
  feed(q, 1 / 25, 30);
  assert.equal(q.level, LEVELS.length - 1);
  feed(q, 1 / 60, 120);
  assert.equal(q.level, LEVELS.length - 1, 'no flicking back and forth');
});

test('fast frames step up, and a tab switch is ignored', () => {
  const q = new Quality(() => {});
  q.frame(5);
  assert.equal(q.level, 1);
  feed(q, 1 / 60, 15);
  assert.equal(q.level, 0);
});
