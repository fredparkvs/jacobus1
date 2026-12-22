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
import { createAudio } from './audio.js';
import { createTraffic } from './traffic.js';
import { createTrafficModel } from './traffic-model.js';
import { loadSettings, saveSettings } from './settings.js';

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
car.s = 60; // leaves road behind the parked car for the title shot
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

const prefs = loadSettings();
let settings = LEVELS[1];
function resize() {
  const w = canvas.clientWidth || innerWidth;
  const h = canvas.clientHeight || innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, settings.pixelRatio));
  renderer.setSize(w, h, false);
  chase.resize(w, h);
}
function useLevel(next) {
  settings = next;
  scene.fog.far = next.distance;
  resize();
  $('film').hidden = !prefs.film || next.pixelRatio < 1.2;
}
const quality = new Quality((next) => prefs.graphics === 'auto' && useLevel(next));
new ResizeObserver(resize).observe(canvas);
resize();

const audio = createAudio();
Object.assign(audio.volume, { music: prefs.music, sfx: prefs.sfx, muted: prefs.muted });
audio.setStation(prefs.station);
const traffic = createTraffic();
const others = [createTrafficModel(0x2fd5c9, false), createTrafficModel(0xd94f9e, true)];
scene.add(...others);

// Keep the screen awake where the browser allows it.
let wakeLock = null;
let started = false;
let intro = 1; // 1 on the title screen, easing to 0 as we pull away
let quietAt = 0;
let hintAt = null;
async function stayAwake() {
  try {
    if (!wakeLock || wakeLock.released) wakeLock = await navigator.wakeLock?.request('screen');
  } catch {
    // Refused (low battery, unsupported frame): driving still works.
  }
}
const wake = () => {
  document.body.classList.remove('quiet');
  quietAt = time + 4;
};
const HINTS = { touch: 'Drag to steer', keys: 'Arrow keys or WASD to steer', pad: 'Left stick to steer' };

function start() {
  if (started) return;
  started = true;
  document.body.classList.remove('titled');
  audio.start();
  stayAwake();
  wake();
  if (!prefs.seenHint) {
    $('hint').textContent = HINTS[input.device()];
    $('hint').style.opacity = 1;
    hintAt = time + 7;
  }
}
function save() {
  saveSettings(prefs);
}
function setHood(hood) {
  prefs.hood = chase.hood = hood;
  $('set-hood').checked = hood;
  save();
}
const actions = {
  start,
  view: () => started && setHood(!chase.hood),
  radio() {
    if (!started) return;
    $('radio').textContent = audio.nextStation();
    prefs.station = audio.stationIndex();
    save();
    wake();
  },
  mute() {
    prefs.muted = audio.volume.muted = !audio.volume.muted;
    $('set-muted').checked = prefs.muted;
    audio.apply();
    save();
  },
};
const input = createInput(canvas, $('pedal'), (kind) => {
  if (!started) {
    if (kind === 'keys') start();
    return;
  }
  audio.start();
  stayAwake();
  wake();
  $('panel').hidden = true;
}, actions);

$('start').addEventListener('click', start);
$('camera').addEventListener('click', actions.view);
$('radio').addEventListener('click', actions.radio);
$('gear').addEventListener('click', () => {
  $('panel').hidden = !$('panel').hidden;
  wake();
});
$('radio').textContent = audio.station();
chase.hood = prefs.hood;
if (/iPhone|iPad|iPod/.test(navigator.userAgent)) $('silent').hidden = false;

// Settings panel.
function applyGraphics() {
  if (prefs.graphics === 'high') useLevel(LEVELS[0]);
  else if (prefs.graphics === 'low') useLevel(LEVELS[3]);
  else useLevel(LEVELS[quality.level]);
}
for (const key of ['music', 'sfx', 'muted', 'hood', 'graphics', 'film', 'units']) {
  const field = $(`set-${key}`);
  const toggle = field.type === 'checkbox';
  if (toggle) field.checked = prefs[key];
  else field.value = prefs[key];
  field.addEventListener(field.type === 'range' ? 'input' : 'change', () => {
    prefs[key] = toggle ? field.checked : field.type === 'range' ? Number(field.value) : field.value;
    Object.assign(audio.volume, { music: prefs.music, sfx: prefs.sfx, muted: prefs.muted });
    audio.apply();
    if (key === 'hood') chase.hood = prefs.hood;
    if (key === 'graphics' || key === 'film') applyGraphics();
    save();
  });
}
applyGraphics();

for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (e) => e.preventDefault());
}
document.addEventListener('touchmove', (e) => !e.target.closest('#panel') && e.preventDefault(), { passive: false });

document.body.classList.add('titled');
car.speed = 0;

let last = null;
let time = 0;
let paused = document.hidden;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  last = null; // resume from where we stopped, with no jump
  input.clear();
  quality.reset();
  audio.suspend(paused);
  if (!paused && started) stayAwake();
});

renderer.setAnimationLoop((now) => {
  if (paused) return;
  const raw = last === null ? 0 : (now - last) / 1000;
  last = now;
  const dt = Math.min(raw, 0.05);
  time += dt;
  if (raw > 0 && started) quality.frame(raw);

  const controls = input.read();
  if (started) {
    clock += dt;
    intro = calm() ? 0 : Math.max(0, intro - dt / 1.8);
    // The doors close before the car pulls away.
    if (intro < 0.55) updateCar(car, controls, dt);
    traffic.update(car, dt);
  }
  model.setDoors(started ? Math.max(0, (intro - 0.6) / 0.4) : 1);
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
  chase.update(road, car, o, dt, intro);
  traffic.cars.forEach((c, i) => {
    const mesh = others[i];
    mesh.visible = c.active;
    if (!c.active) return;
    const at = road.at(c.s, c.lateral);
    mesh.position.set(at.x - o.x, at.y - o.y, at.z - o.z);
    mesh.rotation.y = -at.h + (c.dir < 0 ? Math.PI : 0);
  });
  audio.update({ speed: started ? car.speed : 0, night, desert: regionMix(car.s), rumble: car.rumble }, time);
  const factor = prefs.units === 'mph' ? 2.23694 : 3.6;
  $('kmh').textContent = Math.round(car.speed * factor);
  $('unit').textContent = prefs.units.toUpperCase();
  if (started && time > quietAt && $('panel').hidden) document.body.classList.add('quiet');
  if (hintAt !== null && time > hintAt) {
    hintAt = null;
    $('hint').style.opacity = 0;
    prefs.seenHint = true;
    save();
  }
  sky.update({
    camera: chase.camera, heading: p.h + intro * 0.3, night, desert: regionMix(car.s), floorY: world.floorY,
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
hot?.snapshot?.(() => (started ? { s: car.s, lateral: car.lateral, hood: chase.hood, clock } : null));
if (hot?.ready) hot.ready(restore);
else restore(hot?.data);

// Read-only hook used by the automated tests.
window.__sundayDrive = {
  car,
  setClock: (seconds) => (clock = seconds),
  audio: audio.stats,
  traffic: traffic.cars,
  stats: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, level: quality.level, paused, started }),
  carTriangles() {
    let n = 0;
    model.root.traverse((m) => {
      if (m.geometry) n += (m.geometry.index ?? m.geometry.attributes.position).count / 3;
    });
    return n;
  },
};
