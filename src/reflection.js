// A tiny cube map painted from the sky colours, so paint and chrome catch the sunset.
import * as THREE from 'three';

export function createReflection(palette) {
  const faces = Array.from({ length: 6 }, () => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    return c;
  });
  const texture = new THREE.CubeTexture(faces);
  texture.colorSpace = THREE.SRGBColorSpace;

  // Face order: +x, -x, +y, -y, +z, -z (ahead, where the sun is).
  const paint = () => {
    faces.forEach((canvas, face) => {
      const c = canvas.getContext('2d');
      const css = (colour) => `#${colour.getHexString()}`;
      const g = c.createLinearGradient(0, 0, 0, 32);
      if (face === 2) {
        g.addColorStop(0, css(palette.top));
        g.addColorStop(1, css(palette.top));
      } else if (face === 3) {
        g.addColorStop(0, '#160a2a');
        g.addColorStop(1, '#160a2a');
      } else {
        g.addColorStop(0, css(palette.top));
        g.addColorStop(0.3, css(palette.mid));
        g.addColorStop(0.5, css(palette.horizon));
        g.addColorStop(0.56, '#2a1040');
        g.addColorStop(1, '#160a2a');
      }
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
      if (face === 5) {
        c.fillStyle = css(palette.sunTop);
        c.beginPath();
        c.arc(16, 13, 4, 0, Math.PI * 2);
        c.fill();
      }
    });
    texture.needsUpdate = true;
  };

  let painted = null;
  return {
    texture,
    update(night) {
      if (painted !== null && Math.abs(night - painted) < 0.08) return;
      painted = night;
      paint();
    },
  };
}
