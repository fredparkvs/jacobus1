// The road surface and the land either side of it, rebuilt as the car moves on.
import * as THREE from 'three';
import { STEP, AHEAD, BEHIND } from './road.js';
import { ROAD_HALF } from './drive.js';
import { OFFSETS, SEA, crossSection } from './terrain.js';
import { regionMix, bridgeness } from './journey.js';

const COUNT = AHEAD + BEHIND;

// Flat strips across the road as [from, to, lift, colour(index)].
const ROAD = [
  [-ROAD_HALF - 0.6, -ROAD_HALF, 0, (i) => (i % 2 ? 0xff5fc4 : 0x3a2250)],
  [ROAD_HALF, ROAD_HALF + 0.6, 0, (i) => (i % 2 ? 0xff5fc4 : 0x3a2250)],
  [-ROAD_HALF, ROAD_HALF, 0, () => 0x1b1526],
  [-0.09, 0.09, 0.015, (i) => (i % 3 === 0 ? 0x5ff2ff : null)],
  [-ROAD_HALF + 0.25, -ROAD_HALF + 0.4, 0.015, () => 0x5ff2ff],
  [ROAD_HALF - 0.4, ROAD_HALF - 0.25, 0.015, () => 0x5ff2ff],
];

// Land colours from the road outwards, one per gap between OFFSETS.
const LAND = {
  right: [0x4a2066, 0x3d1558, 0x2e0f4a, 0xb0508c],
  left: [0x4a2066, 0x572472, 0x3c1660, 0x2c0f4c],
  desert: [0x8a3070, 0x742a6c, 0x6c2768, 0x652466],
};

export function createWorld(scene) {
  const geo = new THREE.BufferGeometry();
  const strips = ROAD.length + (OFFSETS.length - 1) * 2 + 4;
  const verts = new Float32Array(strips * COUNT * 18);
  const colors = new Float32Array(verts.length);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);

  const colour = new THREE.Color();
  const desertColour = new THREE.Color();
  let builtAt = null;
  let v = 0;

  // Vertices are written relative to an origin near the car, which keeps
  // precision steady however far the drive goes.
  const api = {
    origin: { x: 0, y: 0, z: 0 },
    start: 0,
    count: COUNT,
    floorY: SEA,
    update(road, s) {
      const base = Math.floor(s / STEP) - BEHIND;
      // The floor is the sea on the coast and sits just under the road in the desert.
      let low = Infinity;
      for (let i = base; i < base + COUNT; i += 8) low = Math.min(low, road.sample(i).y);
      const floorY = SEA + (low - 2 - SEA) * regionMix(s);
      if (base === builtAt) return false;
      builtAt = base;
      const start = Math.max(base, road.first);
      const o = road.sample(start);
      api.origin = { x: o.x, y: o.y, z: o.z };
      api.start = start;
      api.floorY = floorY;

      v = 0;
      const put = (p, offset, y) => {
        verts[v] = p.x - o.x + Math.cos(p.h) * offset;
        verts[v + 1] = y - o.y;
        verts[v + 2] = p.z - o.z + Math.sin(p.h) * offset;
        colors[v] = colour.r;
        colors[v + 1] = colour.g;
        colors[v + 2] = colour.b;
        v += 3;
      };
      // One quad joining offset0/height0 to offset1/height1 between samples a and b.
      const quad = (a, b, x0, ya0, yb0, x1, ya1, yb1) => {
        put(a, x0, ya0); put(a, x1, ya1); put(b, x1, yb1);
        put(a, x0, ya0); put(b, x1, yb1); put(b, x0, yb0);
      };

      let left = crossSection(start, -1, road.sample(start).y, floorY);
      let right = crossSection(start, 1, road.sample(start).y, floorY);
      for (let i = start; i < start + COUNT - 1; i++) {
        const a = road.sample(i);
        const b = road.sample(i + 1);
        const nextLeft = crossSection(i + 1, -1, b.y, floorY);
        const nextRight = crossSection(i + 1, 1, b.y, floorY);
        const d = regionMix(i * STEP);
        const bridge = bridgeness(i * STEP) * (1 - d);
        const band = i % 6 < 3 ? 1 : 0.88;

        for (const [from, to, lift, pick] of ROAD) {
          const hex = pick(i);
          if (hex === null) continue;
          colour.setHex(hex);
          quad(a, b, from, a.y + lift, b.y + lift, to, a.y + lift, b.y + lift);
        }
        for (const [side, here, next, tones] of [[-1, left, nextLeft, LAND.left], [1, right, nextRight, LAND.right]]) {
          for (let k = 0; k < OFFSETS.length - 1; k++) {
            colour.setHex(tones[k]).lerp(desertColour.setHex(LAND.desert[k]), d).multiplyScalar(band);
            quad(a, b, side * OFFSETS[k], here[k], next[k], side * OFFSETS[k + 1], here[k + 1], next[k + 1]);
          }
        }

        // Guard rail on the ocean side, both sides on the bridge, plus the deck edge.
        for (const side of [1, -1]) {
          const rail = side > 0 ? d < 0.5 : bridge > 0.5;
          if (!rail) continue;
          const x = side * (ROAD_HALF + 0.9);
          colour.setHex(0xff77cc);
          quad(a, b, x, a.y + 0.55, b.y + 0.55, x, a.y + 0.75, b.y + 0.75);
          if (bridge > 0.5) {
            colour.setHex(0x2a0f4a);
            quad(a, b, side * OFFSETS[0], a.y - 1.4, b.y - 1.4, side * OFFSETS[0], a.y, b.y);
          }
        }
        left = nextLeft;
        right = nextRight;
      }
      geo.setDrawRange(0, v / 3);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      return true;
    },
  };
  return api;
}
