// Builds the hosted version: the same single file, plus link preview and home screen extras.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const url = (process.env.SITE_URL || 'https://fredparkvs.github.io/jacobus1/').replace(/\/?$/, '/');
const description = 'A relaxing neon synthwave cruise down the California coast. Turn the key.';
const tags = `
  <meta name="description" content="${description}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Sunday Drive" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${url}preview.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="apple-touch-icon" href="icon-180.png" />
  <link rel="icon" href="icon-192.png" />
  <link rel="manifest" href="manifest.webmanifest" />
`;

rmSync('dist-site', { recursive: true, force: true });
mkdirSync('dist-site');
cpSync('static', 'dist-site', { recursive: true });
const html = readFileSync('dist/sunday-drive.html', 'utf8');
if (!html.includes('</title>')) throw new Error('No title tag to add the link preview after');
writeFileSync('dist-site/index.html', html.replace('</title>', () => `</title>${tags}`));
console.log(`dist-site/ ready for ${url}`);
