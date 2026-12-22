// Drives the built file in a phone-sized browser with the network switched off.
const { chromium, webkit } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');

const file = 'file://' + path.resolve('dist/sunday-drive.html');
const shots = process.env.SHOTS;
// WebKit is the engine behind iPhone Safari. CI runs both.
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;

async function run(name, viewport) {
  const browser = await engine.launch(engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {});
  const context = await browser.newContext({ viewport, deviceScaleFactor: shots ? 2 : 1, hasTouch: true, isMobile: true });
  // WebKit cannot open a local file while "offline", so cut off the web by routing instead.
  if (engine === webkit) await context.route(/^(https?|wss?):/, (route) => route.abort());
  else await context.setOffline(true);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => !/^(file|data|blob):/.test(r.url()) && requests.push(r.url()));
  await page.goto(file);
  await page.waitForFunction(() => window.__sundayDrive, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const parked = await page.evaluate(() => window.__sundayDrive.car.s);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__sundayDrive.car.s), parked, 'parked on the title screen');
  if (shots) await page.screenshot({ path: `${shots}/${name}-title.png` });
  await page.click('#start');
  await page.waitForFunction(() => window.__sundayDrive.car.s > 90, null, { timeout: 30000 });
  const sound = await page.evaluate(() => window.__sundayDrive.audio());
  assert.equal(sound.state, 'running', 'one tap starts the sound');
  assert.ok(sound.notes > 4, 'music is playing');
  await page.click('#radio');
  assert.equal(await page.evaluate(() => window.__sundayDrive.audio().station), 'neon');
  await page.click('#gear');
  await page.check('#set-muted');
  await page.selectOption('#set-units', 'mph');
  if (shots) await page.screenshot({ path: `${shots}/${name}-settings.png` });
  await page.click('#gear');
  const state = () => page.evaluate(() => ({ ...window.__sundayDrive.car }));
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });

  const { width, height } = viewport;
  const before = await state();
  await page.mouse.move(width / 2, height * 0.6);
  await page.mouse.down();
  await page.mouse.move(width / 2 - 120, height * 0.6, { steps: 4 });
  await page.waitForTimeout(1200);
  const steered = await state();
  if (shots) await page.screenshot({ path: `${shots}/${name}-steer.png` });
  await page.mouse.up();
  assert.ok(steered.lateral < before.lateral - 0.5, `drag left moves the car left (${before.lateral} -> ${steered.lateral})`);

  await page.hover('#pedal');
  await page.mouse.down();
  const slow = (await state()).speed;
  await page.waitForTimeout(1500);
  assert.ok((await state()).speed > slow + 3, 'GO speeds the car up');
  await page.mouse.up();

  const setHidden = (hidden) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  await page.waitForTimeout(200);
  assert.equal((await page.evaluate(() => window.__sundayDrive.audio())).state, 'suspended', 'music pauses when hidden');
  const frozen = (await state()).s;
  await page.waitForTimeout(1500);
  assert.equal((await state()).s, frozen, 'nothing moves while hidden');
  await setHidden(false);
  await page.waitForTimeout(300);
  const resumed = (await state()).s - frozen;
  assert.ok(resumed > 0 && resumed < 30, `resumes without a jump (${resumed} m)`);

  await page.click('#camera');
  await page.waitForTimeout(500);
  if (shots) await page.screenshot({ path: `${shots}/${name}-hood.png` });

  await page.setViewportSize({ width: height, height: width });
  await page.waitForTimeout(500);
  const size = await page.evaluate(() => {
    const c = document.getElementById('view');
    return [c.clientWidth, c.clientHeight, c.width / c.height, document.documentElement.scrollHeight];
  });
  assert.equal(size[0], height, 'canvas follows rotation');
  assert.ok(Math.abs(size[2] - height / width) < 0.02, 'drawing buffer matches');
  assert.ok(size[3] <= width, 'no page scroll');

  const wheel = (await state()).lateral;
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  assert.ok((await state()).lateral < wheel - 0.3, 'arrow keys steer');
  await page.keyboard.press('r');
  assert.equal(await page.evaluate(() => window.__sundayDrive.audio().station), 'desert', 'R changes station');
  await page.keyboard.press('r');
  await page.keyboard.press('r');

  await page.reload();
  await page.waitForFunction(() => window.__sundayDrive, null, { timeout: 30000 });
  assert.equal(await page.textContent('#radio'), 'NEON DRIVE 101.7', 'station is remembered');
  assert.ok(await page.isChecked('#set-muted'), 'mute is remembered');

  const triangles = await page.evaluate(() => window.__sundayDrive.carTriangles());
  assert.ok(triangles < 15000, `car triangles: ${triangles}`);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log(`ok ${engine.name()} ${name}: car ${triangles} triangles, no errors, no network requests`);
  await browser.close();
}

Promise.all([
  run('portrait', { width: 390, height: 844 }),
  run('landscape', { width: 844, height: 390 }),
]).catch((e) => {
  console.error(e);
  process.exit(1);
});
