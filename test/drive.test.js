import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCar, updateCar, HOME_LANE, LIMIT, CRUISE, FAST } from '../src/drive.js';

const run = (car, input, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) updateCar(car, input, dt);
  return car;
};

test('with no input the car settles in its lane and keeps going', () => {
  const car = run(createCar(), {}, 60);
  assert.ok(Math.abs(car.lateral - HOME_LANE) < 0.01);
  assert.ok(Math.abs(car.speed - CRUISE) < 0.01);
  assert.ok(car.s > 1400);
});

test('holding the wheel hard over never leaves the road, then eases back', () => {
  for (const steer of [-1, 1, -50, 50]) {
    const car = createCar();
    for (let t = 0; t < 1200; t++) {
      updateCar(car, { steer }, 1 / 60);
      assert.ok(Math.abs(car.lateral) <= LIMIT);
    }
    assert.ok(car.rumble > 0, 'edge is felt');
    run(car, {}, 10);
    assert.ok(Math.abs(car.lateral - HOME_LANE) < 0.05);
    assert.equal(car.rumble, 0);
  }
});

test('the pedal speeds up and lifting slows down again', () => {
  const car = run(createCar(), { fast: true }, 10);
  assert.ok(car.speed > FAST - 0.5);
  run(car, {}, 15);
  assert.ok(Math.abs(car.speed - CRUISE) < 0.1);
});

test('steering behaves the same at 30 and 120 fps', () => {
  const a = run(createCar(), { steer: -0.5 }, 1, 1 / 30);
  const b = run(createCar(), { steer: -0.5 }, 1, 1 / 120);
  assert.ok(Math.abs(a.lateral - b.lateral) < 0.25);
});
