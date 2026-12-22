import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeSong, note, scaleOf, STATIONS, STEPS } from '../src/music.js';

const PITCHED = ['pad', 'bass', 'arp', 'lead'];

test('every note is in key and strong-beat melody notes sit on the chord', () => {
  for (let station = 0; station < STATIONS.length; station++) {
    for (let n = 0; n < 60; n++) {
      const song = composeSong(station, n, 99);
      const scale = scaleOf(song.mode);
      for (const bar of song.bars) {
        const chord = [0, 2, 4, 6].map((k) => note(song.root, song.mode, bar.degree + k) % 12);
        for (const e of bar.events) {
          assert.ok(e.step >= 0 && e.step < STEPS && e.len > 0 && e.vel > 0 && e.vel <= 1);
          if (!PITCHED.includes(e.voice)) continue;
          assert.ok(scale.includes((e.midi - song.root + 120) % 12), `${e.voice} out of key`);
          assert.ok(e.midi >= 28 && e.midi < 96, `${e.voice} register ${e.midi}`);
          if (e.voice === 'lead' && e.step % 4 === 0) assert.ok(chord.includes(e.midi % 12), 'sour note');
        }
      }
    }
  }
});

test('20 minutes on any station has no repeated song, and each has a shape', () => {
  for (let station = 0; station < STATIONS.length; station++) {
    const seen = new Set();
    let seconds = 0;
    for (let n = 0; seconds < 1200; n++) {
      const song = composeSong(station, n, 5);
      seconds += (song.bars.length * 4 * 60) / song.bpm;
      seen.add(JSON.stringify(song.bars));
      assert.equal(seen.size, n + 1);
      assert.equal(song.bars[0].section, 'intro');
      assert.equal(song.bars.at(-1).section, 'outro');
    }
  }
  assert.deepEqual(composeSong(1, 3, 5), composeSong(1, 3, 5));
});
