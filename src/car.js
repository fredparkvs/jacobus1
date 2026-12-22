// An original early-70s wedge, built in code. Forward is -z; units are metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PAINT = new THREE.MeshPhongMaterial({ color: 0xffa60a, shininess: 90, specular: 0x886655, flatShading: true });
const SHADE = new THREE.MeshLambertMaterial({ color: 0xb86a00, flatShading: true });
const GLASS = new THREE.MeshPhongMaterial({ color: 0x180d2e, shininess: 160, specular: 0xff77cc, flatShading: true });
const BLACK = new THREE.MeshLambertMaterial({ color: 0x0c0a10, flatShading: true });
const METAL = new THREE.MeshPhongMaterial({ color: 0xcfd2dc, shininess: 120, flatShading: true });
const LAMP = new THREE.MeshBasicMaterial({ color: 0xff2a3d });
const AMBER = new THREE.MeshBasicMaterial({ color: 0xff8a1f });

// Side profile as [forward, height], with the slanted rear wheel arch.
const PROFILE = [
  [2.07, 0.25], [2.07, 0.38], [1.3, 0.66], [0.78, 0.75], [-0.2, 0.8], [-1.2, 0.86], [-2.02, 0.8],
  [-2.07, 0.7], [-1.99, 0.3], [-1.82, 0.22], [-1.55, 0.22], [-1.52, 0.56], [-1.3, 0.72], [-0.86, 0.72],
  [-0.68, 0.2], [0.9, 0.2], [1.02, 0.5], [1.16, 0.58], [1.44, 0.58], [1.59, 0.5], [1.72, 0.2], [1.96, 0.19],
];

function lerpTable(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    const [x0, y0] = table[i - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return table[table.length - 1][1];
}

const widthAt = (f) => lerpTable([[-2.07, 0.9], [-1.2, 0.95], [0, 0.93], [1.3, 0.9], [2.07, 0.79]], f);

function bodyGeometry() {
  const shape = new THREE.Shape(PROFILE.map(([f, y]) => new THREE.Vector2(f, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false });
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = p.getX(i);
    const y = p.getY(i);
    const side = p.getZ(i) - 1; // -1 or +1
    const tumble = 1 - Math.max(0, y - 0.58) * 0.28;
    p.setXYZ(i, side * widthAt(f) * tumble, y, -f);
  }
  geo.computeVertexNormals();
  return geo;
}

// A closed shape from two matching quads (bottom and top), each [left, right] x [front, back].
function slab(bottom, top, material) {
  const pts = [...bottom, ...top].map(([x, y, f]) => new THREE.Vector3(x, y, -f));
  const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]];
  const centre = pts.reduce((c, v) => c.add(v), new THREE.Vector3()).divideScalar(8);
  const verts = [];
  for (const [a, b, c, d] of faces) {
    for (const tri of [[a, b, c], [a, c, d]]) {
      const [u, v, w] = tri.map((i) => pts[i]);
      const n = v.clone().sub(u).cross(w.clone().sub(u));
      const outward = n.dot(u.clone().sub(centre)) >= 0;
      for (const q of outward ? [u, v, w] : [u, w, v]) verts.push(q.x, q.y, q.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

// Flat quad from four [x, y, forward] corners.
function panel(corners, material) {
  const [a, b, c, d] = corners.map(([x, y, f]) => [x, y, -f]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

const box = (w, h, l, x, y, f, material) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), material);
  m.position.set(x, y, -f);
  return m;
};

function wheel(width) {
  const spin = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, width, 24), BLACK);
  tyre.rotation.z = Math.PI / 2;
  spin.add(tyre);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.005);
    const rim = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), METAL);
    rim.position.x = x;
    rim.rotation.y = (side * Math.PI) / 2;
    spin.add(rim);
    for (let i = 0; i < 5; i++) { // telephone-dial holes
      const a = (i / 5) * Math.PI * 2;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.058, 10), BLACK);
      hole.position.set(x + side * 0.006, Math.sin(a) * 0.13, Math.cos(a) * 0.13);
      hole.rotation.y = rim.rotation.y;
      spin.add(hole);
    }
  }
  return spin;
}

function glowTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x / (size - 1) - 0.5, y / (size - 1) - 0.5) * 2;
      data.set([255, 45, 170, Math.round(150 * Math.max(0, 1 - d) ** 1.4)], (y * size + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Join a group's parts that share a finish, so the car costs only a few draw calls.
function fuse(group) {
  const byFinish = new Map();
  for (const mesh of group.children.filter((c) => c.isMesh)) {
    mesh.updateMatrix();
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.deleteAttribute('uv');
    geo.applyMatrix4(mesh.matrix);
    const key = `${mesh.material.type}-${mesh.material.color.getHex()}`;
    if (!byFinish.has(key)) byFinish.set(key, { material: mesh.material, parts: [] });
    byFinish.get(key).parts.push(geo);
    group.remove(mesh);
  }
  for (const { material, parts } of byFinish.values()) group.add(new THREE.Mesh(mergeGeometries(parts), material));
}

export function createCarModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(new THREE.Mesh(bodyGeometry(), PAINT));
  body.add(box(1.2, 0.36, 3, 0, 0.4, -0.08, BLACK)); // floor pan, hides the see-through arches

  // Cabin: windscreen carries on the line of the nose, then a short flat roof.
  body.add(slab(
    [[-0.74, 0.72, 0.82], [0.74, 0.72, 0.82], [0.7, 0.82, -1.15], [-0.7, 0.82, -1.15]],
    [[-0.55, 1.09, -0.08], [0.55, 1.09, -0.08], [0.55, 1.09, -0.62], [-0.55, 1.09, -0.62]],
    GLASS,
  ));
  body.add(box(1.14, 0.05, 0.62, 0, 1.105, -0.35, PAINT));

  for (const s of [-1, 1]) {
    // A-pillar, then the raised air box behind each side window.
    body.add(panel([[s * 0.745, 0.73, 0.82], [s * 0.7, 0.75, 0.82], [s * 0.52, 1.115, -0.08], [s * 0.565, 1.1, -0.08]], PAINT));
    body.add(slab(
      [[s * 0.5, 0.8, -0.45], [s * 0.86, 0.79, -0.45], [s * 0.86, 0.82, -1.65], [s * 0.5, 0.82, -1.65]],
      [[s * 0.52, 1.09, -0.62], [s * 0.66, 1.06, -0.62], [s * 0.8, 0.93, -1.6], [s * 0.56, 0.93, -1.6]],
      PAINT,
    ));
    body.add(panel([[s * 0.66, 1.03, -0.6], [s * 0.86, 0.82, -0.5], [s * 0.87, 0.85, -0.95], [s * 0.69, 1.015, -0.82]], BLACK));
    // Side intake duct and sill.
    body.add(panel([[s * 0.94, 0.62, -0.75], [s * 0.945, 0.42, -0.68], [s * 0.937, 0.45, 0.25], [s * 0.935, 0.48, 0.25]], BLACK));
    body.add(box(0.04, 0.09, 1.55, s * 0.92, 0.24, 0.1, BLACK));
    // Tail lamps.
    body.add(panel([[s * 0.36, 0.66, -2.085], [s * 0.82, 0.66, -2.085], [s * 0.76, 0.52, -2.065], [s * 0.36, 0.52, -2.065]], LAMP));
    body.add(panel([[s * 0.66, 0.655, -2.09], [s * 0.81, 0.655, -2.09], [s * 0.77, 0.56, -2.075], [s * 0.66, 0.56, -2.075]], AMBER));
    // Closed pop-up headlamp covers.
    body.add(panel([[s * 0.38, 0.485, 1.82], [s * 0.66, 0.485, 1.82], [s * 0.66, 0.6, 1.5], [s * 0.38, 0.6, 1.5]], SHADE));
    for (const x of [0.16, 0.3]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), METAL);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(s * x, 0.37, 2.04);
      body.add(tip);
    }
  }
  // Tail panel, engine deck slats, front splitter.
  body.add(panel([[-0.86, 0.69, -2.08], [0.86, 0.69, -2.08], [0.76, 0.49, -2.055], [-0.76, 0.49, -2.055]], BLACK));
  for (let i = 0; i < 4; i++) body.add(box(0.8, 0.025, 0.07, 0, 0.875 - i * 0.012, -1.3 - i * 0.17, BLACK));
  body.add(box(1.55, 0.05, 0.16, 0, 0.22, 2.02, BLACK));

  // Soft underglow that grounds the car on the road.
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.6),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.025;
  root.add(glow);

  const spins = [];
  const steers = [];
  for (const [f, x, width, front] of [[1.3, 0.82, 0.26, true], [-1.15, 0.85, 0.36, false]]) {
    for (const s of [-1, 1]) {
      const hub = new THREE.Group();
      hub.position.set(s * x, 0.32, -f);
      const w = wheel(width);
      fuse(w);
      hub.add(w);
      root.add(hub);
      spins.push(w);
      if (front) steers.push(hub);
    }
  }
  // Panels are flat, so every finish is drawn from both sides.
  for (const m of [PAINT, SHADE, GLASS, BLACK, METAL, LAMP, AMBER]) m.side = THREE.DoubleSide;
  fuse(body);

  // Light trails behind the tail lamps, which show up after dark.
  const trail = new THREE.MeshBasicMaterial({
    color: 0xff2a5a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexColors: true, side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.34, 1.6, 1, 1).rotateX(-Math.PI / 2).translate(s * 0.6, 0.55, 2.9);
    const fade = [];
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const v = geo.attributes.position.getZ(i) < 3 ? 1 : 0;
      fade.push(v, v, v);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
    body.add(new THREE.Mesh(geo, trail));
  }

  const setReflection = (texture) => {
    for (const [material, amount] of [[PAINT, 0.22], [GLASS, 0.65], [METAL, 0.6]]) {
      material.envMap = texture;
      material.combine = THREE.MixOperation;
      material.reflectivity = amount;
      material.needsUpdate = true;
    }
  };

  // A little self-light keeps the paint orange after dark.
  const setNight = (night) => {
    PAINT.emissive.setHex(0xff7a00).multiplyScalar(night * 0.3);
    SHADE.emissive.setHex(0xb85a00).multiplyScalar(night * 0.25);
    trail.opacity = night * 0.6;
  };

  return { root, body, spins, steers, setReflection, setNight };
}

export function animateCar(model, car, dt, time, calm) {
  for (const w of model.spins) w.rotation.x -= (car.speed * dt) / 0.32;
  for (const hub of model.steers) hub.rotation.y = -car.side * 0.045;
  const k = calm ? 0 : 1;
  model.body.rotation.z = car.side * 0.006 * k;
  model.body.rotation.x = car.accel * 0.002 * k;
  model.body.position.y = car.rumble * Math.sin(time * 70) * 0.012 * k;
}
