// Boxy 70s saloon and wagon.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const part = (w, h, l, colour, x, y, z) => {
  const g = new THREE.BoxGeometry(w, h, l).translate(x, y, z).toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(colour);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
};

export function createTrafficModel(paint, wagon) {
  const parts = [
    part(1.75, 0.55, 4.3, paint, 0, 0.62, 0),
    part(1.55, 0.5, wagon ? 2.7 : 1.9, 0x1d0f3a, 0, 1.12, wagon ? 0.65 : 0.25),
    part(1.6, 0.08, wagon ? 2.75 : 1.95, paint, 0, 1.41, wagon ? 0.65 : 0.25),
  ];
  for (const x of [-0.82, 0.82]) {
    for (const z of [-1.4, 1.4]) parts.push(part(0.25, 0.6, 0.62, 0x0c0a10, x, 0.3, z));
    parts.push(part(0.35, 0.16, 0.05, 0xfff1b0, x * 0.68, 0.7, -2.17)); // headlamps face forward
    parts.push(part(0.4, 0.16, 0.05, 0xff2a3d, x * 0.68, 0.7, 2.17));
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
