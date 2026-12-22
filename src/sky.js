// Sky with the striped sun and stars, the sea or desert floor, and the mountains.
import * as THREE from 'three';
import { hash } from './journey.js';

const skyShader = {
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 top, mid, horizon, sunTop, sunBottom, sunDir;
    uniform float night;
    varying vec3 vDir;
    float rand(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec3 d = normalize(vDir);
      float h = max(d.y, 0.0);
      vec3 col = mix(horizon, mid, smoothstep(0.0, 0.16, h));
      col = mix(col, top, smoothstep(0.14, 0.55, h));

      vec2 cell = floor(vec2(atan(d.x, -d.z), d.y) * 260.0);
      float star = step(0.992, rand(cell)) * smoothstep(0.1, 0.35, h);
      col += vec3(star * (0.25 + 0.75 * night) * rand(cell + 7.0));

      // Sun: a disc cut by stripes that widen toward the bottom.
      vec3 right = normalize(cross(sunDir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, sunDir);
      vec2 p = vec2(dot(d, right), dot(d, up)) / 0.2;
      float front = step(0.0, dot(d, sunDir));
      float r = length(p);
      col += sunBottom * front * 0.35 * exp(-max(r - 1.0, 0.0) * 2.2);
      float gap = clamp((0.55 - p.y) * 0.5, 0.0, 0.65);
      float stripe = p.y > 0.55 ? 1.0 : step(gap, fract(p.y * 6.0));
      float disc = (1.0 - smoothstep(0.985, 1.0, r)) * stripe * front;
      col = mix(col, mix(sunBottom, sunTop, smoothstep(-0.7, 0.9, p.y)), disc);

      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
};

const floorShader = {
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform vec3 sea, sand, horizon, sunBottom, sunDir;
    uniform vec2 shift;
    uniform float desert, time, far;
    varying vec3 vWorld;
    void main() {
      vec3 v = vWorld - cameraPosition;
      float dist = length(v.xz);
      vec2 w = vWorld.xz + shift;

      // Sea: a broken reflection under the sun, and slow swell lines.
      float across = dot(v.xz, normalize(vec2(-sunDir.z, sunDir.x)));
      float ahead = step(0.0, dot(v.xz, sunDir.xz));
      float streak = ahead * exp(-abs(across) / (6.0 + dist * 0.07));
      float ripple = step(0.45, fract(w.y * 0.09 + sin(w.x * 0.05 + time) * 0.6 + time * 0.25));
      vec3 water = sea + sunBottom * streak * (0.25 + 0.75 * ripple) + sea * ripple * 0.25;

      // Desert: a faint neon grid.
      vec2 g = abs(fract(w / 16.0 - 0.5) - 0.5) / fwidth(w / 16.0);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      vec3 ground = mix(sand, sunBottom, line * 0.45);

      vec3 col = mix(water, ground, desert);
      col = mix(col, horizon, smoothstep(far * 0.35, far * 1.3, dist));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
};

// A jagged range on an arc ahead. Azimuth 0 is straight down the road, negative is left.
function range(from, to, height, seed, fill, line) {
  const group = new THREE.Group();
  const steps = 48;
  const solid = [];
  const edges = [];
  const point = (k) => {
    const a = from + ((to - from) * k) / steps;
    const ends = Math.sin((Math.PI * k) / steps) ** 0.5;
    const notch = Math.min(1, 0.25 + Math.abs(a) * 2.2); // keep the sun clear
    const h = k % 2 ? height * (0.45 + 0.55 * hash(k, seed)) : height * 0.25 * (1 + hash(k, seed + 1));
    return [Math.sin(a) * 660, h * ends * notch, -Math.cos(a) * 660];
  };
  for (let k = 0; k < steps; k++) {
    const a = point(k);
    const b = point(k + 1);
    const a0 = [a[0], -20, a[2]];
    const b0 = [b[0], -20, b[2]];
    solid.push(...a0, ...b0, ...b, ...a0, ...b, ...a);
    edges.push(...a, ...b);
    if (line !== null && k % 2) edges.push(...a, ...a0, ...a, ...point(Math.min(steps, k + 3)));
  }
  const geometry = (values) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
  const body = new THREE.Mesh(geometry(solid), new THREE.MeshBasicMaterial({ color: fill, fog: false, side: THREE.DoubleSide, transparent: true }));
  group.add(body);
  if (line !== null) group.add(new THREE.LineSegments(geometry(edges), new THREE.LineBasicMaterial({ color: line, fog: false, transparent: true })));
  return group;
}

export function createSky(scene, palette) {
  const uniforms = {
    top: { value: palette.top }, mid: { value: palette.mid }, horizon: { value: palette.horizon },
    sunTop: { value: palette.sunTop }, sunBottom: { value: palette.sunBottom }, sea: { value: palette.sea },
    sand: { value: palette.sand }, sunDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() },
    night: { value: 0 }, desert: { value: 0 }, time: { value: 0 }, far: { value: 500 },
    shift: { value: new THREE.Vector2() },
  };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(800, 32, 16),
    new THREE.ShaderMaterial({ ...skyShader, uniforms, side: THREE.BackSide, depthWrite: false }),
  );
  dome.renderOrder = -2;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ ...floorShader, uniforms }),
  );
  const desertRange = range(-1.9, 1.9, 75, 3, 0x2a0b45, 0xff4fc8);
  const headland = range(-1.9, -0.18, 60, 9, 0x2c0f55, null);
  for (const m of [dome, floor, desertRange, headland]) {
    m.traverse((o) => (o.frustumCulled = false));
    scene.add(m);
  }

  const fade = (group, amount) => {
    group.visible = amount > 0.01;
    group.traverse((o) => o.material && (o.material.opacity = amount));
  };

  return {
    // heading is the camera's; the sun drifts with bends but stays in view.
    update({ camera, heading, night, desert, floorY, origin, time, far }) {
      const azimuth = heading * 0.7;
      uniforms.sunDir.value.set(Math.sin(azimuth), 0.135, -Math.cos(azimuth)).normalize();
      uniforms.night.value = night;
      uniforms.desert.value = desert;
      uniforms.time.value = time;
      uniforms.far.value = far;
      uniforms.shift.value.set(origin.x % 1600, origin.z % 1600);
      dome.position.copy(camera.position);
      floor.position.set(camera.position.x, floorY - origin.y, camera.position.z);
      for (const m of [desertRange, headland]) m.position.set(camera.position.x, floorY - origin.y, camera.position.z);
      fade(desertRange, desert);
      fade(headland, 1 - desert);
    },
  };
}
