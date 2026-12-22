import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTraffic } from '../src/traffic.js';
import { createCar, updateCar } from '../src/drive.js';

test('traffic never touches the player, however they steer', () => {
  let seed = 1;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const traffic = createTraffic(random);
  const car = createCar();
  let steer = 0;
  let passes = 0;
  for (let t = 0; t < 60 * 60 * 30; t++) {
    if (t % 20 === 0) steer = random() * 4 - 2;
    updateCar(car, { steer, fast: random() > 0.5 }, 1 / 60);
    traffic.update(car, 1 / 60);
    for (const c of traffic.cars) {
      if (!c.active || Math.abs(c.s - car.s) > 4.4) continue;
      passes += 1;
      assert.ok(Math.abs(c.lateral - car.lateral) > 2, `touched at frame ${t}`);
    }
  }
  assert.ok(passes > 100, 'cars were actually met');
  assert.equal(traffic.cars.length, 2);
});
