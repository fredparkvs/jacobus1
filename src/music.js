// The composer. Pure and seeded: it writes songs as note lists, the synth plays them.
export const STEPS = 16; // per bar

const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };

export const STATIONS = [
  {
    id: 'coastline', name: 'COASTLINE 88.1', mode: 'major', bpm: [82, 92],
    progressions: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 2, 5], [0, 2, 3, 4], [1, 4, 0, 5], [0, 3, 1, 4]],
    kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 6, 8, 14], arpEvery: 2, lead: 0.55,
  },
  {
    id: 'neon', name: 'NEON DRIVE 101.7', mode: 'minor', bpm: [104, 118],
    progressions: [[0, 5, 2, 6], [0, 3, 6, 2], [0, 6, 5, 6], [5, 6, 0, 0], [0, 2, 6, 3], [0, 5, 3, 4]],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 2, 4, 6, 8, 10, 12, 14], arpEvery: 1, lead: 0.7,
  },
  {
    id: 'desert', name: 'DESERT FM 94.5', mode: 'dorian', bpm: [68, 78],
    progressions: [[0, 3, 0, 3], [0, 6, 3, 0], [0, 2, 3, 6], [0, 1, 3, 0], [0, 6, 0, 4]],
    kick: [0, 10], snare: [8], hat: [4, 12], bass: [0, 11], arpEvery: 4, lead: 0.35,
  },
];

export const FORM = [
  ['intro', 4], ['verse', 8], ['build', 4], ['chorus', 8], ['verse', 8], ['breakdown', 4], ['chorus', 8], ['outro', 4],
];

const PARTS = {
  intro: ['pad', 'arp'],
  verse: ['pad', 'bass', 'drums', 'arp'],
  build: ['pad', 'bass', 'drums', 'arp', 'fill'],
  chorus: ['pad', 'bass', 'drums', 'arp', 'lead'],
  breakdown: ['pad', 'lead'],
  outro: ['pad', 'arp', 'bass'],
};

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The midi note for a scale degree; degrees past 6 roll into the next octave.
export function note(root, mode, degree, octave = 0) {
  const scale = MODES[mode];
  const n = scale.length;
  return root + scale[((degree % n) + n) % n] + 12 * (Math.floor(degree / n) + octave);
}

export const scaleOf = (mode) => MODES[mode];

export function composeSong(stationIndex, number, seed = 1) {
  const station = STATIONS[stationIndex];
  const rand = random(Math.imul(seed, 7919) + stationIndex * 100003 + number * 31);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const root = 40 + Math.floor(rand() * 10); // key, E2 to C#3
  const bpm = Math.round(station.bpm[0] + rand() * (station.bpm[1] - station.bpm[0]));
  const verse = pick(station.progressions);
  const chorus = pick(station.progressions.filter((p) => p !== verse));
  const arpShape = pick([[0, 1, 2, 3], [0, 2, 1, 3], [3, 2, 1, 0], [0, 1, 2, 3, 2, 1], [0, 2, 3, 2]]);

  // A two-bar rhythm and contour, reused so the tune is memorable.
  const rhythm = [0, 1].map(() => {
    const steps = [0];
    for (let s = 2; s < STEPS; s += 2) if (rand() < station.lead * 0.7) steps.push(s);
    return steps;
  });
  const contour = Array.from({ length: 32 }, () => pick([-2, -1, -1, 1, 1, 2, 0]));

  const bars = [];
  for (const [section, length] of FORM) {
    const has = (part) => PARTS[section].includes(part);
    const progression = section === 'chorus' || section === 'breakdown' ? chorus : verse;
    let melody = 9;
    for (let b = 0; b < length; b++) {
      const degree = progression[b % progression.length];
      const chord = [0, 2, 4, 6].map((k) => degree + k);
      const events = [];
      const add = (voice, step, midi, len, vel) => events.push({ voice, step, midi, len, vel });

      if (has('pad')) for (const d of chord) add('pad', 0, note(root, station.mode, d, 1), STEPS, 0.5);
      if (has('bass')) {
        station.bass.forEach((s, k) => add('bass', s, note(root, station.mode, k % 4 === 3 ? degree + 4 : degree, -1), 2, 0.8));
      }
      if (has('arp')) {
        for (let s = 0, k = 0; s < STEPS; s += station.arpEvery, k++) {
          add('arp', s, note(root, station.mode, chord[arpShape[k % arpShape.length]], 2), station.arpEvery, k % 4 ? 0.35 : 0.5);
        }
      }
      if (has('drums')) {
        for (const s of station.kick) add('kick', s, 0, 1, 0.9);
        for (const s of station.snare) add('snare', s, 0, 1, 0.7);
        for (const s of station.hat) add('hat', s, 0, 1, 0.35);
        for (let s = 1; s < STEPS; s += 2) add('shaker', s, 0, 1, 0.18); // joins in at speed
      }
      if (has('fill') && b === length - 1) for (let s = 8; s < STEPS; s++) add('snare', s, 0, 1, 0.25 + (s - 8) * 0.07);
      if (has('lead')) {
        const steps = rhythm[b % 2];
        steps.forEach((s, k) => {
          melody += contour[(b % 4) * 8 + (k % 8)];
          melody = Math.max(5, Math.min(15, melody));
          // Strong beats land on the chord so nothing sounds sour.
          if (s % 4 === 0) {
            const tones = [-7, 0, 7, 14].flatMap((o) => chord.map((d) => d + o));
            melody = tones.reduce((best, d) => (Math.abs(d - melody) < Math.abs(best - melody) ? d : best));
          }
          const len = (steps[k + 1] ?? STEPS) - s;
          add('lead', s, note(root, station.mode, melody, 1), len, 0.6);
        });
      }
      bars.push({ section, degree, events });
    }
  }
  return { station: station.id, mode: station.mode, root, bpm, bars };
}
