// Build check: dist/ may contain no image except exported character PNGs,
// and never a photo or notes.txt. Compares file contents, since the bundler
// renames files.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const chars = join(root, 'Characters');
const IMAGE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.bmp', '.svg', '.ico', '.tif', '.tiff']);

const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

if (!existsSync(dist)) {
  console.error('check-dist: dist/ not found, run the build first');
  process.exit(1);
}

const approved = new Set();
const forbidden = new Map(); // photos and notes sit directly in Characters/
for (const name of readdirSync(chars)) {
  const p = join(chars, name);
  if (statSync(p).isDirectory()) for (const f of walk(p)) approved.add(hash(f));
  else forbidden.set(hash(p), name);
}

const problems = [];
for (const file of walk(dist)) {
  const rel = relative(root, file);
  const h = hash(file);
  if (forbidden.has(h)) problems.push(`${rel} is a copy of Characters/${forbidden.get(h)}`);
  else if (IMAGE.has(extname(file).toLowerCase()) && !approved.has(h)) problems.push(`${rel} is an image that is not an exported character PNG`);
}

if (problems.length) {
  console.error('check-dist: FAILED\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('check-dist: ok, no photos or unapproved images in dist/');
