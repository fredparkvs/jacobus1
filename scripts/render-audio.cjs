// Renders each radio station offline, checks levels and writes WAV files to listen to.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const out = process.argv[2] || 'dist/audio';
const root = path.resolve(__dirname, '..');

(async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ root, configFile: false, server: { port: 5198 }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5198/README.md');
  fs.mkdirSync(out, { recursive: true });
  for (let station = 0; station < 3; station++) {
    const result = await page.evaluate(async (index) => {
      const { createSynth } = await import('/src/synth.js');
      const { composeSong, STEPS } = await import('/src/music.js');
      const rate = 22050;
      const seconds = 40;
      const ctx = new OfflineAudioContext(2, rate * seconds, rate);
      const synth = createSynth(ctx);
      const song = composeSong(index, 0, 7);
      synth.setTempo(song.bpm);
      const step = 60 / song.bpm / 4;
      const from = 12; // start at the verse, so the sample reaches the chorus
      let t = 0.05;
      for (let b = from; t < seconds - 1 && b < song.bars.length; b++) {
        for (let s = 0; s < STEPS; s++, t += step) {
          for (const e of song.bars[b].events) if (e.step === s && e.voice !== 'shaker') synth.play(e, t, step);
        }
      }
      const audio = await ctx.startRendering();
      const left = audio.getChannelData(0);
      const right = audio.getChannelData(1);
      let peak = 0;
      let sum = 0;
      const pcm = new Int16Array(left.length * 2);
      for (let i = 0; i < left.length; i++) {
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        sum += left[i] ** 2;
        pcm[i * 2] = Math.max(-1, Math.min(1, left[i])) * 32767;
        pcm[i * 2 + 1] = Math.max(-1, Math.min(1, right[i])) * 32767;
      }
      let binary = '';
      const bytes = new Uint8Array(pcm.buffer);
      for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { name: song.station, rate, peak, rms: Math.sqrt(sum / left.length), pcm: btoa(binary) };
    }, station);
    const pcm = Buffer.from(result.pcm, 'base64');
    const header = Buffer.alloc(44);
    header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVEfmt ', 8);
    header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
    header.writeUInt32LE(result.rate, 24); header.writeUInt32LE(result.rate * 4, 28);
    header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(path.join(out, `${result.name}.wav`), Buffer.concat([header, pcm]));
    console.log(`${result.name}: peak ${result.peak.toFixed(2)}, rms ${result.rms.toFixed(3)}`);
    assert.ok(result.rms > 0.02, 'audible');
    assert.ok(result.peak < 1, 'no clipping');
  }
  await browser.close();
  await server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
