import * as THREE from 'three';
import { Road } from './road.js';
import { createCar, updateCar } from './drive.js';
import { createCarModel, animateCar } from './car.js';
import { createWorld } from './world.js';
import { createScenery } from './scenery.js';
import { createSky } from './sky.js';
import { createPalette } from './palette.js';
import { createReflection } from './reflection.js';
import { regionMix, nightness } from './journey.js';
import { createChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { Quality, LEVELS } from './quality.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  $('error').style.display = 'grid';
  throw err;
}

const scene = new THREE.Scene();
const palette = createPalette();
scene.fog = new THREE.Fog(palette.horizon, 90, 560);
const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1.9);
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-4, 6, 5);
scene.add(hemi, sun);

const road = new Road();
const car = createCar();
const world = createWorld(scene);
const model = createCarModel();
scene.add(model.root);
const scenery = createScenery(scene);
const sky = createSky(scene, palette);
const reflection = createReflection(palette);
model.setReflection(reflection.texture);
let clock = 0; // seconds of driving, which sets the time of day
let scenerySparse = 0;

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => motion.matches;
const chase = createChaseCamera(calm);

let settings = LEVELS[1];
function resize() {
  const w = canvas.clientWidth || innerWidth;
  const h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, settings.pixelRatio));
  renderer.setSize(w, h, false);
  chase.resize(w, h);
}
const quality = new Quality((next) => {
  settings = next;
  scene.fog.far = next.distance;
  resize();
});
new ResizeObserver(resize).observe(canvas);
resize();

// Keep the screen awake where the browser allows it.
let wakeLock = null;
let started = false;
async function stayAwake() {
  try {
    if (!wakeLock || wakeLock.released) wakeLock = await navigator.wakeLock?.request('screen');
  } catch {
    // Refused (low battery, unsupported frame): driving still works.
  }
}
function firstTouch() {
  started = true;
  stayAwake();
  setTimeout(() => ($('hint').style.opacity = 0), 2500);
}
const input = createInput(canvas, $('pedal'), firstTouch);

$('camera').addEventListener('click', () => (chase.hood = !chase.hood));
for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (e) => e.preventDefault());
}
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

let last = null;
let time = 0;
let paused = document.hidden;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  last = null; // resume from where we stopped, with no jump
  input.clear();
  quality.reset();
  if (!paused && started) stayAwake();
});

renderer.setAnimationLoop((now) => {
  if (paused) return;
  const raw = last === null ? 0 : (now - last) / 1000;
  last = now;
  const dt = Math.min(raw, 0.05);
  time += dt;
  clock += dt;
  if (raw > 0) quality.frame(raw);

  updateCar(car, input.read(), dt);
  road.ensure(car.s);
  const moved = world.update(road, car.s);
  if (moved || settings.posts !== scenerySparse) {
    scenerySparse = settings.posts;
    scenery.update(road, world, scenerySparse);
  }

  const night = nightness(clock);
  palette.update(night);
  scene.fog.color.copy(palette.horizon);
  hemi.color.copy(palette.hemiSky);
  hemi.groundColor.copy(palette.hemiGround);
  sun.color.copy(palette.key);
  reflection.update(night);
  model.setNight(night);

  const o = world.origin;
  const p = road.at(car.s, car.lateral);
  const next = road.at(car.s + 3, car.lateral);
  model.root.position.set(p.x - o.x, p.y - o.y, p.z - o.z);
  model.root.rotation.set(Math.atan2(next.y - p.y, 3), -(p.h + Math.atan2(car.side, car.speed) * 0.9), 0, 'YXZ');
  animateCar(model, car, dt, time, calm());
  chase.update(road, car, o, dt);
  sky.update({
    camera: chase.camera, heading: p.h, night, desert: regionMix(car.s), floorY: world.floorY,
    origin: o, time, far: scene.fog.far,
  });
  renderer.render(scene, chase.camera);
});

// Keep the drive's place if the hosting page reloads with a new version.
const hot = window.claude?.hot;
const restore = (data) => {
  if (Number.isFinite(data?.s)) {
    car.s = data.s;
    car.lateral = data.lateral;
    clock = data.clock || 0;
    chase.hood = data.hood;
  }
};
hot?.snapshot?.(() => ({ s: car.s, lateral: car.lateral, hood: chase.hood, clock }));
if (hot?.ready) hot.ready(restore);
else restore(hot?.data);

// Read-only hook used by the automated tests.
window.__sundayDrive = {
  car,
  setClock: (seconds) => (clock = seconds),
  stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, level: quality.level, paused }),
  carTriangles() {
    let n = 0;
    model.root.traverse((m) => {
      if (m.geometry) n += (m.geometry.index ?? m.geometry.attributes.position).count / 3;
    });
    return n;
  },
};
