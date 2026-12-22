// The endless road. Shape is a pure function of distance, so it never runs out.
// Heading is a sum of sines (bounded), so the road can never loop back on itself.

export const STEP = 4; // metres between samples
export const AHEAD = 170;
export const BEHIND = 14;

const BENDS = [[0.36, 610, 0.3], [0.18, 353, 2.1], [0.08, 227, 4.4]]; // radians, metres, phase
const HILLS = [[6.0, 1130, 1.0], [2.4, 467, 3.3], [0.8, 263, 5.2]]; // metres, metres, phase

const wave = (table, s) => table.reduce((sum, [amp, len, ph]) => sum + amp * Math.sin((s / len) * Math.PI * 2 + ph), 0);

export const headingAt = (s) => wave(BENDS, s);
export const heightAt = (s) => wave(HILLS, s);

export class Road {
  constructor() {
    this.first = 0; // index of the oldest sample kept
    this.samples = [{ x: 0, y: heightAt(0), z: 0, h: headingAt(0) }];
    this.ensure(0);
  }

  get last() {
    return this.first + this.samples.length - 1;
  }

  // Generate far enough ahead of distance s and drop what is well behind.
  ensure(s) {
    const i = Math.floor(s / STEP);
    while (this.last < i + AHEAD) {
      const prev = this.samples[this.samples.length - 1];
      const d = (this.last + 1) * STEP;
      const mid = headingAt(d - STEP / 2);
      this.samples.push({
        x: prev.x + Math.sin(mid) * STEP,
        y: heightAt(d),
        z: prev.z - Math.cos(mid) * STEP,
        h: headingAt(d),
      });
    }
    const drop = i - BEHIND - this.first;
    if (drop > 0) {
      this.samples.splice(0, drop);
      this.first += drop;
    }
  }

  sample(index) {
    return this.samples[Math.max(0, Math.min(this.samples.length - 1, index - this.first))];
  }

  // Position and heading at distance s, offset sideways (positive is right).
  at(s, lateral = 0) {
    const i = Math.floor(s / STEP);
    const t = s / STEP - i;
    const a = this.sample(i);
    const b = this.sample(i + 1);
    const h = a.h + (b.h - a.h) * t;
    return {
      x: a.x + (b.x - a.x) * t + Math.cos(h) * lateral,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t + Math.sin(h) * lateral,
      h,
    };
  }
}
