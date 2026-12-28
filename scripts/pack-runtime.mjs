// @ts-check
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import {PACK_ARGUMENTS, WORKSPACE_ROOT, readSdkPackageDirectories} from './sdk-packages.mjs';

const directory = process.env['QRCODESDK_PACKAGES'];
assert.ok(
  directory && path.isAbsolute(directory),
  'QRCODESDK_PACKAGES must be an absolute directory',
);

const packages = await readSdkPackageDirectories();

// Turbo cannot depend on a task of every package from a root task, so the root turbo.json lists
// the builds. Catch a package that was added without its build.
/** @type {{tasks: Record<string, {dependsOn?: string[]}>}} */
const turbo = JSON.parse(await readFile(path.join(WORKSPACE_ROOT, 'turbo.json'), 'utf8'));
const builds = new Set(turbo.tasks['//#pack:runtime']?.dependsOn);
const missingBuilds = [...packages.keys()].filter((name) => !builds.has(`${name}#build`));
assert.deepEqual(
  missingBuilds,
  [],
  `The //#pack:runtime task in turbo.json must depend on the build of every SDK package`,
);

await mkdir(directory, {recursive: true});
for (const [name, packageDirectory] of packages) {
  const result = spawnSync(
    'pnpm',
    ['--dir', packageDirectory, ...PACK_ARGUMENTS, '--pack-destination', directory],
    {cwd: WORKSPACE_ROOT, stdio: 'inherit'},
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Packing ${name} failed`);
}
