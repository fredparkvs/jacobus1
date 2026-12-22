// Everything standing beside the road. Placement is a pure function of the road
// sample number, so the same spot always looks the same and memory never grows.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STEP } from './road.js';
import { ROAD_HALF } from './drive.js';
import { SEA, groundAt } from './terrain.js';
import { hash, regionMix, bridgeness, REGION } from './journey.js';

// Tint a geometry and move it into place, ready for merging.
function part(geometry, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(1, 1, 1),
  ));
  const c = new THREE.Color(colour);
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}
const box = (w, h, l, colour, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, l), colour, x, y, z, rx, ry, rz);
const cyl = (top, bottom, h, colour, x, y, z, rx, ry, rz, sides = 7) =>
  part(new THREE.CylinderGeometry(top, bottom, h, sides), colour, x, y, z, rx, ry, rz);

function palm() {
  const parts = [cyl(0.14, 0.3, 4, 0x2a0d3e, 0, 2, 0, 0, 0, -0.06), cyl(0.11, 0.14, 3, 0x2a0d3e, 0.3, 5.4, 0, 0, 0, -0.12)];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const frond = new THREE.ConeGeometry(0.45, 3, 3).scale(1, 1, 0.15).rotateZ(-Math.PI / 2 - 0.45).translate(1.3, -0.3, 0);
    parts.push(part(frond, 0x1c0830, 0.5, 6.9, 0, 0, a, 0));
  }
  return mergeGeometries(parts);
}
function joshua() {
  const c = 0x3a1248;
  return mergeGeometries([
    cyl(0.2, 0.3, 2.4, c, 0, 1.2, 0),
    cyl(0.14, 0.18, 1.6, c, 0.55, 2.7, 0, 0, 0, -0.75), cyl(0.14, 0.18, 1.5, c, -0.5, 2.9, 0, 0, 0, 0.65),
    part(new THREE.IcosahedronGeometry(0.5, 0), 0x561a5e, 1.15, 3.35, 0),
    part(new THREE.IcosahedronGeometry(0.5, 0), 0x561a5e, -1, 3.55, 0),
  ]);
}
function cactus() {
  const c = 0x1f0f52;
  return mergeGeometries([
    cyl(0.28, 0.3, 3.4, c, 0, 1.7, 0), cyl(0.16, 0.16, 0.8, c, 0.55, 1.6, 0, 0, 0, Math.PI / 2),
    cyl(0.18, 0.18, 1.3, c, 0.9, 2.2, 0), cyl(0.15, 0.15, 0.7, c, -0.5, 2.1, 0, 0, 0, Math.PI / 2),
    cyl(0.17, 0.17, 1, c, -0.8, 2.55, 0),
  ]);
}
const mesa = () => mergeGeometries([
  cyl(5, 7.5, 5, 0x4a1458, 0, 2.5, 0, 0, 0, 0, 7), cyl(3.8, 4.6, 3, 0x6a1c66, 0, 6.5, 0, 0, 0, 0, 7),
  cyl(3.9, 3.9, 0.25, 0xff5fa8, 0, 8.1, 0, 0, 0, 0, 7),
]);
function house() {
  const parts = [
    box(4.2, 2.4, 3.6, 0x3a165c, 0, 1.2, 0), cyl(0, 3.2, 1.5, 0x1e0a36, 0, 3.15, 0, 0, Math.PI / 4, 0, 4),
    box(0.3, 4, 0.3, 0x2a0d3e, -1.6, -1.8, 1.4), box(0.3, 4, 0.3, 0x2a0d3e, 1.6, -1.8, 1.4),
  ];
  for (const x of [-1.2, 0.2, 1.4]) parts.push(box(0.7, 0.8, 0.1, 0xffd36a, x, 1.3, 1.82));
  return mergeGeometries(parts);
}
const lighthouse = () => mergeGeometries([
  cyl(3.5, 6, 3, 0x2a0d46, 0, 1.5, 0), cyl(1.3, 2, 11, 0xd9a6e0, 0, 8.5, 0, 0, 0, 0, 10),
  cyl(1.55, 1.7, 2, 0xff3d9a, 0, 8, 0, 0, 0, 0, 10), cyl(1.1, 1.1, 1.5, 0xfff1a8, 0, 14.7, 0),
  cyl(0, 1.6, 1.4, 0x3a0f5c, 0, 16.1, 0),
]);
function pier() {
  const parts = [box(46, 0.35, 3, 0x2a0d3e, 23, 0, 0)];
  for (let x = 2; x <= 46; x += 5.5) {
    parts.push(box(0.4, 6, 0.4, 0x1c0830, x, -3, -1.2), box(0.4, 6, 0.4, 0x1c0830, x, -3, 1.2));
    parts.push(box(0.1, 1.4, 0.1, 0x3a165c, x, 0.8, 1.3), box(0.3, 0.3, 0.3, 0xffd36a, x, 1.6, 1.3));
  }
  return mergeGeometries(parts);
}
function tower() {
  const x = ROAD_HALF + 1.7;
  return mergeGeometries([
    box(0.9, 40, 1.1, 0xc2307e, -x, -2, 0), box(0.9, 40, 1.1, 0xc2307e, x, -2, 0),
    box(x * 2, 0.8, 0.7, 0xff5fc4, 0, 9, 0), box(x * 2, 0.8, 0.7, 0xff5fc4, 0, 15, 0),
    box(0.4, 0.4, 0.4, 0xfff1a8, -x, 18.4, 0), box(0.4, 0.4, 0.4, 0xfff1a8, x, 18.4, 0),
  ]);
}
const post = () => mergeGeometries([box(0.12, 0.9, 0.12, 0x8a4a9a, 0, 0.45, 0), box(0.16, 0.18, 0.14, 0xffb0e0, 0, 0.95, 0)]);
const pole = () => mergeGeometries([cyl(0.12, 0.17, 7.5, 0x23092f, 0, 3.75, 0), box(1.9, 0.14, 0.14, 0x23092f, 0, 7, 0)]);

function sign(top, bottom, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  c.fillStyle = '#14052a';
  c.fillRect(0, 0, 512, 256);
  c.shadowColor = colour;
  c.shadowBlur = 24;
  c.strokeStyle = colour;
  c.lineWidth = 10;
  c.strokeRect(20, 20, 472, 216);
  c.textAlign = 'center';
  c.fillStyle = '#fff';
  c.font = '900 92px system-ui, sans-serif';
  c.fillText(top, 256, 128, 430);
  c.fillStyle = colour;
  c.font = '700 58px system-ui, sans-serif';
  c.fillText(bottom, 256, 204, 430);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.y = 5.5;
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), new THREE.MeshBasicMaterial({ color: 0x3a165c }));
  leg.position.set(0, 2, -0.2);
  group.add(face, leg);
  return group;
}

const SIGN_EVERY = 225; // samples

export function createScenery(scene) {
  // Unlit, so shapes stay as crisp neon-age silhouettes against the sky.
  const solid = new THREE.MeshBasicMaterial({ vertexColors: true });
  const kinds = {};
  for (const [name, geometry, capacity] of [
    ['palm', palm(), 80], ['joshua', joshua(), 90], ['cactus', cactus(), 90], ['mesa', mesa(), 24],
    ['house', house(), 16], ['lighthouse', lighthouse(), 3], ['pier', pier(), 3], ['tower', tower(), 10],
    ['post', post(), 90], ['pole', pole(), 24],
  ]) {
    const m = new THREE.InstancedMesh(geometry, solid, capacity);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    kinds[name] = m;
  }

  const signs = [
    sign('STARDUST', 'MOTEL · VACANCY', '#ff4fc8'),
    sign('PINK CACTUS', 'DINER · OPEN LATE', '#5ff2ff'),
    sign('MIRAGE', 'GAS · LAST STOP', '#ffd36a'),
  ];
  for (const s of signs) scene.add(s);

  const wireGeo = new THREE.BufferGeometry();
  const wire = new Float32Array(24 * 12);
  wireGeo.setAttribute('position', new THREE.BufferAttribute(wire, 3).setUsage(THREE.DynamicDrawUsage));
  const wires = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x1c0830 }));
  wires.frustumCulled = false;
  scene.add(wires);

  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const position = new THREE.Vector3();
  const size = new THREE.Vector3();

  return {
    // sparse: 1 draws everything, 2 thins out the small things.
    update(road, world, sparse) {
      const { origin: o, start, floorY, count } = world;
      for (const m of Object.values(kinds)) m.count = 0;

      const spot = (p, offset) => ({ x: p.x - o.x + Math.cos(p.h) * offset, z: p.z - o.z + Math.sin(p.h) * offset });
      const place = (name, p, offset, y, scale = 1, turn = 0) => {
        const m = kinds[name];
        if (m.count >= m.instanceMatrix.count) return;
        const at = spot(p, offset);
        position.set(at.x, y - o.y, at.z);
        quat.setFromAxisAngle(up, turn - p.h);
        size.setScalar(scale);
        m.setMatrixAt(m.count++, matrix.compose(position, quat, size));
      };
      const stand = (name, i, p, offset, scale, turn) => place(name, p, offset, groundAt(i, offset, p.y, floorY) - 0.1, scale, turn);

      const poles = [];
      for (let i = start; i < start + count; i++) {
        const p = road.sample(i);
        const s = i * STEP;
        const d = regionMix(s);
        const bridge = bridgeness(s) * (1 - d);
        const local = ((i % (REGION / STEP * 2)) + REGION / STEP * 2) % (REGION / STEP * 2);
        const coastal = bridge < 0.05 && hash(i, 1) >= d; // thins out as the desert takes over
        const arid = hash(i, 1) < d;

        if (i % (5 * sparse) === 0 && coastal) stand('palm', i, p, 7 + hash(i, 2) * 3, 0.8 + hash(i, 3) * 0.5, hash(i, 4) * 6);
        if (i % (13 * sparse) === 0 && coastal) stand('palm', i, p, -(6.5 + hash(i, 5) * 2), 0.7 + hash(i, 6) * 0.4, hash(i, 7) * 6);
        if (coastal && hash(i, 8) < 0.035) place('house', p, 17 + hash(i, 9) * 12, groundAt(i, 22, p.y, floorY) + 2.6, 1, -Math.PI / 2);
        if (coastal && (local === 190 || local === 900)) place('lighthouse', p, 40, SEA);
        if (coastal && (local === 230 || local === 1080)) place('pier', p, 20, SEA + 2.5);
        if (bridge > 0.5 && i % 30 === 0) place('tower', p, 0, p.y);

        if (arid) {
          if (hash(i, 10) < 0.3 / sparse) stand('joshua', i, p, (hash(i, 11) < 0.5 ? -1 : 1) * (8 + hash(i, 12) * 30), 0.7 + hash(i, 13) * 0.7, hash(i, 14) * 6);
          if (hash(i, 15) < 0.22 / sparse) stand('cactus', i, p, (hash(i, 16) < 0.5 ? -1 : 1) * (7.5 + hash(i, 17) * 25), 0.6 + hash(i, 18) * 0.7, hash(i, 19) * 6);
          if (i % 17 === 0) stand('mesa', i, p, (hash(i, 20) < 0.5 ? -1 : 1) * (50 + hash(i, 21) * 16), 0.7 + hash(i, 22) * 0.9, hash(i, 23) * 6);
          if (i % (6 * sparse) === 0) for (const side of [-1, 1]) stand('post', i, p, side * (ROAD_HALF + 1.4));
          if (i % 10 === 0 && d > 0.5) {
            stand('pole', i, p, -8);
            poles.push({ i, ...spot(p, -8), y: groundAt(i, -8, p.y, floorY) + 7 - o.y, h: p.h });
          }
        }
      }
      for (const m of Object.values(kinds)) m.instanceMatrix.needsUpdate = true;

      let v = 0;
      for (let k = 1; k < poles.length && k <= 24; k++) {
        const a = poles[k - 1];
        const b = poles[k];
        if (b.i - a.i !== 10) continue;
        for (const x of [-0.8, 0.8]) {
          wire.set([a.x + Math.cos(a.h) * x, a.y, a.z + Math.sin(a.h) * x, b.x + Math.cos(b.h) * x, b.y, b.z + Math.sin(b.h) * x], v);
          v += 6;
        }
      }
      wireGeo.setDrawRange(0, v / 3);
      wireGeo.attributes.position.needsUpdate = true;

      // At most one of each sign is in view; they take turns along the desert.
      for (const s of signs) s.visible = false;
      for (let n = Math.ceil((start - 60) / SIGN_EVERY); n * SIGN_EVERY + 60 < start + count; n++) {
        const i = n * SIGN_EVERY + 60;
        if (i < start || regionMix(i * STEP) < 0.9) continue;
        const p = road.sample(i);
        const s = signs[((n % 3) + 3) % 3];
        const at = spot(p, 10);
        s.position.set(at.x, groundAt(i, 10, p.y, floorY) - o.y, at.z);
        s.rotation.y = -p.h - 0.25;
        s.visible = true;
      }
    },
  };
}
