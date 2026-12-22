import * as THREE from 'three';
import { CRUISE, FAST } from './drive.js';

const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createChaseCamera(calm) {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
  const look = new THREE.Vector3();
  let heading = null;
  let lateral = 0;
  let widen = 0;
  let aspect = 1;
  const api = {
    camera,
    hood: false,
    resize(w, h) {
      aspect = w / h;
    },
    update(road, car, origin, dt) {
      const here = road.at(car.s);
      heading = heading === null || calm() ? here.h : damp(heading, here.h, 4, dt);
      lateral = damp(lateral, car.lateral, 6, dt);
      widen = calm() ? 0 : damp(widen, Math.max(0, (car.speed - CRUISE) / (FAST - CRUISE)), 2, dt);

      // Hold a horizontal field of view; portrait gets a taller one so the road stays readable.
      const wide = aspect >= 1;
      const horizontal = (wide ? 82 : 52) + widen * 7;
      const vertical = (2 * Math.atan(Math.tan((horizontal * Math.PI) / 360) / aspect) * 180) / Math.PI;
      camera.fov = Math.min(92, vertical);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const carPos = road.at(car.s, car.lateral);
      if (api.hood) {
        const fx = Math.sin(carPos.h);
        const fz = -Math.cos(carPos.h);
        camera.position.set(carPos.x - origin.x + fx * 1.25, carPos.y - origin.y + 1.12, carPos.z - origin.z + fz * 1.25);
        const ahead = road.at(car.s + 22, car.lateral);
        look.set(ahead.x - origin.x, ahead.y - origin.y + 0.7, ahead.z - origin.z);
      } else {
        const back = wide ? 6.4 : 7.2;
        const base = road.at(car.s, lateral * 0.85);
        camera.position.set(
          base.x - origin.x - Math.sin(heading) * back,
          base.y - origin.y + (wide ? 2.3 : 3.1),
          base.z - origin.z + Math.cos(heading) * back,
        );
        const ahead = road.at(car.s + 14, lateral * 0.8); // looks a little into the bend
        look.set(ahead.x - origin.x, ahead.y - origin.y + (wide ? 0.7 : 0.4), ahead.z - origin.z);
      }
      camera.lookAt(look);
    },
  };
  return api;
}
