// At most two other cars. They move aside for the player, so nobody can collide.
import { LIMIT, HOME_LANE } from './drive.js';

export const CLEAR = 2.3; // sideways gap between car centres
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createTraffic(random = Math.random) {
  const cars = [
    { dir: -1, lane: -HOME_LANE, speed: 20, active: false, wait: 8, s: 0, lateral: 0, side: 1 }, // oncoming
    { dir: 1, lane: HOME_LANE, speed: 19, active: false, wait: 20, s: 0, lateral: 0, side: -1 }, // slower, ahead
  ];
  return {
    cars,
    update(player, dt) {
      for (const c of cars) {
        if (!c.active) {
          c.wait -= dt;
          if (c.wait > 0) continue;
          Object.assign(c, { active: true, s: player.s + 420 + random() * 160, lateral: c.lane, side: 0 });
        }
        c.s += c.dir * c.speed * dt;
        const gap = c.s - player.s;
        if (gap < -40 || gap > 800) {
          c.active = false;
          c.wait = 10 + random() * 30;
          continue;
        }
        let target = c.lane;
        if (gap < 90 && gap > -12) {
          // Pick a side once and stick to it: away from the player, staying on the road if possible.
          if (!c.side) c.side = player.lateral > 0 ? -1 : 1;
          target = c.side > 0 ? Math.max(c.lane, player.lateral + CLEAR) : Math.min(c.lane, player.lateral - CLEAR);
        } else {
          c.side = 0;
        }
        c.lateral += clamp(target - c.lateral, -7 * dt, 7 * dt);
        // Whatever the player does, never overlap when alongside.
        if (c.side && Math.abs(gap) < 10) {
          c.lateral = c.side > 0 ? Math.max(c.lateral, player.lateral + CLEAR) : Math.min(c.lateral, player.lateral - CLEAR);
        }
        c.lateral = clamp(c.lateral, -LIMIT - CLEAR, LIMIT + CLEAR);
      }
    },
  };
}
