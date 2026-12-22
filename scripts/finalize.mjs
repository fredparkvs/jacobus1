// Renames the build to sunday-drive.html and enforces the size budget.
import { renameSync, statSync, readdirSync } from 'node:fs';

const out = 'dist/sunday-drive.html';
renameSync('dist/index.html', out);
const extra = readdirSync('dist').filter((f) => f !== 'sunday-drive.html');
if (extra.length) throw new Error(`Build is not a single file, also produced: ${extra}`);
const bytes = statSync(out).size;
if (bytes > 2 * 1024 * 1024) throw new Error(`Build is ${bytes} bytes, over the 2 MB budget`);
console.log(`${out}: ${(bytes / 1024).toFixed(0)} KB`);
