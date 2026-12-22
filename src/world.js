// Rough first-pass scenery: road, ground strips and reflector posts.
// The neon sunset, coast and desert come in the next milestone.
import * as THREE from 'three';
import { STEP, AHEAD, BEHIND } from './road.js';
import { ROAD_HALF } from './drive.js';

const COUNT = AHEAD + BEHIND;

// Strips across the road as [from, to, lift, colour(index)].
const STRIPS = [
  [-70, -ROAD_HALF - 0.6, -0.08, (i) => (i % 6 < 3 ? 0x33164f : 0x2b1244)],
  [ROAD_HALF + 0.6, 70, -0.08, (i) => (i % 6 < 3 ? 0x33164f : 0x2b1244)],
  [-ROAD_HALF - 0.6, -ROAD_HALF, 0, (i) => (i % 2 ? 0xff5fc4 : 0x3a2250)],
  [ROAD_HALF, ROAD_HALF + 0.6, 0, (i) => (i % 2 ? 0xff5fc4 : 0x3a2250)],
  [-ROAD_HALF, ROAD_HALF, 0, () => 0x1b1526],
  [-0.09, 0.09, 0.012, (i) => (i % 3 === 0 ? 0x5ff2ff : null)],
  [-ROAD_HALF + 0.25, -ROAD_HALF + 0.4, 0.012, () => 0x5ff2ff],
  [ROAD_HALF - 0.4, ROAD_HALF - 0.25, 0.012, () => 0x5ff2ff],
];

export function createWorld(scene) {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array(STRIPS.length * COUNT * 18);
  const colors = new Float32Array(verts.length);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  const ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  ground.frustumCulled = false;
  scene.add(ground);

  const posts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 1, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xff77cc }),
    Math.ceil(COUNT / 6) * 2 + 4,
  );
  posts.frustumCulled = false;
  scene.add(posts);

  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4();
  let builtAt = null;
  let builtEvery = 0;

  // Vertices are written relative to an origin near the car, which keeps
  // precision steady however far the drive goes.
  return {
    origin: { x: 0, y: 0, z: 0 },
    update(road, s, postEvery) {
      const base = Math.floor(s / STEP) - BEHIND;
      if (base === builtAt && postEvery === builtEvery) return;
      builtAt = base;
      builtEvery = postEvery;
      const start = Math.max(base, road.first);
      const o = road.sample(start);
      this.origin = { x: o.x, y: o.y, z: o.z };

      let v = 0;
      const put = (p, offset, lift) => {
        verts[v] = p.x - o.x + Math.cos(p.h) * offset;
        verts[v + 1] = p.y - o.y + lift;
        verts[v + 2] = p.z - o.z + Math.sin(p.h) * offset;
        colors[v] = colour.r;
        colors[v + 1] = colour.g;
        colors[v + 2] = colour.b;
        v += 3;
      };
      for (const [from, to, lift, pick] of STRIPS) {
        for (let i = start; i < start + COUNT - 1; i++) {
          const hex = pick(i);
          if (hex === null) continue;
          colour.setHex(hex);
          const a = road.sample(i);
          const b = road.sample(i + 1);
          put(a, from, lift); put(a, to, lift); put(b, to, lift);
          put(a, from, lift); put(b, to, lift); put(b, from, lift);
        }
      }
      geo.setDrawRange(0, v / 3);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;

      let n = 0;
      const every = 6 * postEvery;
      for (let i = Math.ceil(start / every) * every; i < start + COUNT; i += every) {
        const p = road.sample(i);
        for (const side of [-1, 1]) {
          const offset = side * (ROAD_HALF + 1.6);
          matrix.makeTranslation(p.x - o.x + Math.cos(p.h) * offset, p.y - o.y + 0.45, p.z - o.z + Math.sin(p.h) * offset);
          posts.setMatrixAt(n++, matrix);
        }
      }
      posts.count = n;
      posts.instanceMatrix.needsUpdate = true;
    },
  };
}
