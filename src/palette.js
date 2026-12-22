// Every colour that changes between dusk and night. Pink and purple throughout.
import * as THREE from 'three';

const DUSK = {
  top: 0x2b0f6b, mid: 0xc4278f, horizon: 0xff7a9c, sunTop: 0xffe26a, sunBottom: 0xff2d95,
  sea: 0x3a1a78, sand: 0x6a2468, hemiSky: 0xffc2e4, hemiGround: 0x3a1a66, key: 0xffa877,
};
const NIGHT = {
  top: 0x06021a, mid: 0x251062, horizon: 0x8a2a9e, sunTop: 0xff9ad0, sunBottom: 0x9a2cff,
  sea: 0x120a3c, sand: 0x24103f, hemiSky: 0x9a8cff, hemiGround: 0x1c0c3c, key: 0x8a7dff,
};

const pairs = Object.keys(DUSK).map((k) => [k, new THREE.Color(DUSK[k]), new THREE.Color(NIGHT[k])]);

export function createPalette() {
  const palette = Object.fromEntries(pairs.map(([k, dusk]) => [k, dusk.clone()]));
  palette.update = (night) => {
    for (const [k, dusk, dark] of pairs) palette[k].lerpColors(dusk, dark, night);
  };
  return palette;
}
