// Forgiving handling. The car lives in road coordinates (distance, sideways offset),
// so it follows every bend by itself and cannot crash, spin or get stuck.

export const ROAD_HALF = 4.6;
export const HOME_LANE = 2.1; // right-hand lane centre
export const LIMIT = ROAD_HALF + 0.5; // furthest the car's centre can ever go
export const EDGE = ROAD_HALF - 0.9; // outer wheels reach the rumble strip here
export const CRUISE = 26; // m/s
export const FAST = 42;
export const SLOW = 14;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createCar() {
  return { s: 0, lateral: HOME_LANE, side: 0, speed: CRUISE * 0.6, accel: 0, rumble: 0 };
}

export function updateCar(car, { steer = 0, fast = false, slow = false } = {}, dt) {
  const before = car.speed;
  car.speed = damp(car.speed, fast ? FAST : slow ? SLOW : CRUISE, fast ? 0.7 : 0.5, dt);
  car.accel = dt > 0 ? (car.speed - before) / dt : 0;

  const input = clamp(steer, -1, 1);
  // Steering sets a sideways speed. Letting go drifts gently back to the lane.
  let target = input ? input * 6 : clamp((HOME_LANE - car.lateral) * 0.7, -2.2, 2.2);

  const over = Math.abs(car.lateral) - EDGE;
  car.rumble = clamp(over / (LIMIT - EDGE), 0, 1);
  if (over > 0) target -= Math.sign(car.lateral) * car.rumble * 4.5;

  car.side = damp(car.side, target, input ? 9 : 3, dt);
  car.lateral += car.side * dt;
  if (Math.abs(car.lateral) > LIMIT) {
    car.lateral = Math.sign(car.lateral) * LIMIT;
    car.side = 0;
  }
  car.s += car.speed * dt;
  return car;
}
