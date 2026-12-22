// A long unattended drive that watches for errors, stutter build-up and memory growth.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const minutes = Number(process.env.MINUTES || 30);
// A private copy, so rebuilding while this runs cannot disturb it.
const copy = path.join(require('node:os').tmpdir(), `sunday-drive-soak-${process.pid}.html`);
fs.copyFileSync(path.resolve('dist/sunday-drive.html'), copy);

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('crash', () => errors.push('page crashed'));
  await page.goto('file://' + copy);
  await page.click('#start');
  await page.evaluate(() => {
    window.__frames = 0;
    const tick = () => {
      window.__frames += 1;
      requestAnimationFrame(tick);
    };
    tick();
  });

  const samples = [];
  let frames = 0;
  let notes = 0;
  for (let minute = 1; minute <= minutes; minute++) {
    // Wander across the road and change station now and then.
    const key = minute % 2 ? 'ArrowLeft' : 'ArrowUp';
    await page.keyboard.down(key);
    await page.waitForTimeout(2000);
    await page.keyboard.up(key);
    if (minute % 4 === 0) await page.keyboard.press('r');
    await page.waitForTimeout(58000);

    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const heap = metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1e6;
    const now = await page.evaluate(() => ({
      frames: window.__frames, s: window.__sundayDrive.car.s,
      ...window.__sundayDrive.stats(), audio: window.__sundayDrive.audio(),
    }));
    const sample = { minute, fps: (now.frames - frames) / 60, heap, geometries: now.geometries, textures: now.textures };
    console.log(`min ${minute}: ${sample.fps.toFixed(1)} fps, heap ${heap.toFixed(1)} MB, ${now.geometries} geometries, ${now.textures} textures, ${(now.s / 1000).toFixed(1)} km`);
    assert.ok(now.audio.notes > notes, 'music keeps playing');
    frames = now.frames;
    notes = now.audio.notes;
    samples.push(sample);
    assert.deepEqual(errors, []);
  }
  await browser.close();
  fs.rmSync(copy);

  // Scenery loads the first time it appears, so the baseline starts once both regions have been seen
  // (one full coast and desert takes about 7 minutes).
  const early = samples.slice(7, 12);
  const late = samples.slice(-5);
  const mean = (list, key) => list.reduce((a, b) => a + b[key], 0) / list.length;
  if (samples.length >= 17) {
    assert.ok(mean(late, 'heap') < mean(early, 'heap') + 10, 'memory stays flat');
    assert.ok(mean(late, 'geometries') <= mean(early, 'geometries') + 3, 'no geometry build-up');
    assert.ok(mean(late, 'fps') > mean(early, 'fps') * 0.7, 'no stutter build-up');
  }
  console.log(`ok soak: ${minutes} minutes, no errors, no build-up`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
