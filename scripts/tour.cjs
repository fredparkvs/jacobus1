// Visits every part of the journey in a phone-sized browser and reports rendering cost.
const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');

const file = 'file://' + path.resolve('dist/sunday-drive.html');
const shots = process.env.SHOTS;
// name, distance in metres, seconds on the clock
const STOPS = [
  ['coast-dusk', 120, 0], ['lighthouse', 640, 60], ['pier', 830, 80], ['bridge', 2050, 100], ['to-desert', 5300, 200],
  ['desert', 6050, 150], ['neon-sign', 6465, 260], ['desert-night', 8040, 300], ['coast-night', 11700, 300],
];

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(file);
  await page.waitForFunction(() => window.__sundayDrive, null, { timeout: 30000 });
  await page.click('#start');
  await page.waitForFunction(() => window.__sundayDrive.car.s > 10, null, { timeout: 30000 });
  for (const [name, distance, clock] of STOPS) {
    await page.evaluate(([d, c]) => {
      window.__sundayDrive.car.s = d;
      window.__sundayDrive.setClock(c);
    }, [distance, clock]);
    await page.waitForTimeout(1200);
    const { calls, triangles } = await page.evaluate(() => window.__sundayDrive.stats());
    console.log(`${name}: ${calls} draw calls, ${triangles} triangles`);
    assert.ok(calls < 140, 'draw calls stay phone friendly');
    assert.ok(triangles < 150000, 'triangles stay phone friendly');
    if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
  }
  // Meet the oncoming car.
  await page.evaluate(() => {
    window.__sundayDrive.car.s = 12000;
    Object.assign(window.__sundayDrive.traffic[0], { active: true, s: 12075, lateral: -2.1 });
    window.__sundayDrive.setClock(240);
  });
  await page.waitForTimeout(900);
  if (shots) await page.screenshot({ path: `${shots}/traffic.png` });
  assert.deepEqual(errors, []);
  console.log('ok tour: no errors or warnings');
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
