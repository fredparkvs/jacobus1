// Steps resolution and scenery down when frames run slow, and back up cautiously.

export const LEVELS = [
  { pixelRatio: 2, distance: 600, posts: 1 },
  { pixelRatio: 1.5, distance: 560, posts: 1 },
  { pixelRatio: 1.2, distance: 480, posts: 1 },
  { pixelRatio: 1, distance: 400, posts: 2 },
  { pixelRatio: 0.8, distance: 320, posts: 2 },
];

export class Quality {
  constructor(onChange, start = 1) {
    this.onChange = onChange;
    this.level = start;
    this.ceiling = 0; // best level still worth trying
    this.time = 0;
    this.frames = 0;
    this.good = 0;
  }

  // Call once per frame with the raw frame time in seconds.
  frame(dt) {
    if (dt > 0.25) return this.reset(); // a stall or a tab switch, not a slow device
    this.time += dt;
    this.frames += 1;
    if (this.time < 2) return;
    const avg = this.time / this.frames;
    this.time = this.frames = 0;
    if (avg > 0.022 && this.level < LEVELS.length - 1) {
      this.ceiling = this.level + 1; // do not climb back to a level that struggled
      this.set(this.level + 1);
    } else if (avg < 0.0175) {
      this.good += 1;
      if (this.good >= 5 && this.level > this.ceiling) this.set(this.level - 1);
    } else {
      this.good = 0;
    }
  }

  reset() {
    this.time = this.frames = 0;
  }

  set(level) {
    this.level = level;
    this.good = 0;
    this.onChange(LEVELS[level]);
  }
}
