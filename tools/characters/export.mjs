// Renders every roster character: SVGs + review sheet into art/characters/,
// 512x512 transparent PNGs and a name plate into Characters/<name>/. Photos are never read.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { PLATE, SIZE, VIEWS, renderLineup, renderPlate, renderSheet, renderView } from './style.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const rosterDir = join(here, 'roster');

const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

const entries = [];
for (const file of readdirSync(rosterDir).filter((f) => f.endsWith('.mjs')).sort()) {
  const name = file.replace(/\.mjs$/, '');
  if (!/^[\w-]+$/.test(name)) throw new Error(`Bad roster name: ${name}`);
  const spec = (await import(pathToFileURL(join(rosterDir, file)).href)).default;
  entries.push({ name, spec });
  // output only ever goes into per-character subfolders, never next to the photos
  const artDir = join(root, 'art', 'characters', name);
  const outDir = join(root, 'Characters', name);
  mkdirSync(artDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  for (const view of VIEWS) {
    const svg = renderView(spec, view);
    writeFileSync(join(artDir, `${view}.svg`), svg);
    writeFileSync(join(outDir, `${view}.png`), png(svg, SIZE));
  }
  writeFileSync(join(outDir, 'plate.png'), png(renderPlate(name), PLATE[0]));
  writeFileSync(join(artDir, 'sheet.png'), png(renderSheet(spec, name), SIZE * 2));
  console.log(`${name}: ${VIEWS.length} views + plate`);
}
const lineupWidth = SIZE * Math.min(4, entries.length);
writeFileSync(join(root, 'art', 'characters', 'lineup.png'), png(renderLineup(entries, 'front'), lineupWidth));
writeFileSync(join(root, 'art', 'characters', 'lineup-back.png'), png(renderLineup(entries, 'back'), lineupWidth));
