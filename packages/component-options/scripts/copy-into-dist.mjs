/**
 * Copies the built helper next to the built modules of an adapter and points their imports at the
 * copy. Only for adapters whose build does not bundle workspace packages.
 *
 * Usage: node copy-into-dist.mjs <directory of the adapter's built modules>
 */
import assert from 'node:assert/strict';
import {copyFile, readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const FILE = 'component-options.mjs';
const IMPORT = /(['"])@repo\/component-options\1/gu;

const helperDirectory = path.resolve(import.meta.dirname, '../dist');
const target = path.resolve(process.argv[2]);

let importers = 0;
for (const name of await readdir(target)) {
  if (!/\.(?:m?js|jsx|svelte)$/u.test(name)) continue;
  const file = path.join(target, name);
  const source = await readFile(file, 'utf8');
  const rewritten = source.replace(IMPORT, `$1./${FILE}$1`);
  if (rewritten === source) continue;
  await writeFile(file, rewritten);
  importers += 1;
}
assert.ok(importers > 0, `No module in ${target} imports @repo/component-options`);

await copyFile(path.join(helperDirectory, FILE), path.join(target, FILE));

// The sources of a map are relative to the map, so they change with its location.
const map = JSON.parse(await readFile(path.join(helperDirectory, `${FILE}.map`), 'utf8'));
map.sources = map.sources.map((source) =>
  path.relative(target, path.resolve(helperDirectory, source)).replaceAll(path.sep, '/'),
);
await writeFile(path.join(target, `${FILE}.map`), JSON.stringify(map));
