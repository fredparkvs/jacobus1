// Draws the home screen icons and the link preview image. Run after a build.
const { chromium } = require('playwright');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const icon = `<!doctype html><body style="margin:0"><svg width="100%" height="100%" viewBox="0 0 100 100" style="display:block">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0650"/><stop offset=".7" stop-color="#c4278f"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe26a"/><stop offset="1" stop-color="#ff2d95"/></linearGradient>
<mask id="stripes"><rect width="100" height="100" fill="#fff"/><rect y="45" width="100" height="2" /><rect y="52" width="100" height="3"/><rect y="59" width="100" height="4"/></mask></defs>
<rect width="100" height="100" fill="url(#sky)"/><circle cx="50" cy="42" r="28" fill="url(#sun)" mask="url(#stripes)"/>
<rect y="68" width="100" height="32" fill="#1b1526"/><path d="M44 68h12l26 32H18z" fill="#2a1f3a"/><path d="M49 70h2l3 30h-8z" fill="#5ff2ff"/>
<path d="M22 79l8-13 8-9h24l8 9 8 13-2 6H24z" fill="#ff9a0a"/><path d="M36 66l5-7h18l5 7z" fill="#180d2e"/><rect x="26" y="73" width="48" height="7" fill="#0c0a10"/>
<rect x="28" y="74.5" width="13" height="4" fill="#ff2a3d"/><rect x="59" y="74.5" width="13" height="4" fill="#ff2a3d"/><rect x="24" y="84" width="11" height="6" rx="2" fill="#0c0a10"/><rect x="65" y="84" width="11" height="6" rx="2" fill="#0c0a10"/></svg>`;

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  for (const size of [180, 192, 512]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(icon);
    await page.screenshot({ path: path.join(root, `static/icon-${size}.png`) });
  }
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto('file://' + path.join(root, 'dist/sunday-drive.html'));
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: '#start, #silent { display: none } h1 { font-size: 130px }' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(root, 'static/preview.jpg'), type: 'jpeg', quality: 85 });
  await browser.close();
})();
