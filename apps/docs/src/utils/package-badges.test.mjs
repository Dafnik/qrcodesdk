import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import {
  SDK_SCOPE,
  WORKSPACE_ROOT,
  readSdkPackageDirectories,
} from '../../../../scripts/sdk-packages.mjs';
import {BUNDLE_EXTERNALS} from './package-badges.mjs';

test('bundled sizes leave out every framework peer dependency of the SDK packages', async () => {
  const peerDependencies = new Set();
  for (const directory of (await readSdkPackageDirectories()).values()) {
    const manifest = JSON.parse(
      await readFile(path.join(WORKSPACE_ROOT, directory, 'package.json'), 'utf8'),
    );
    for (const name of Object.keys(manifest.peerDependencies ?? {})) {
      if (!name.startsWith(SDK_SCOPE)) peerDependencies.add(name);
    }
  }

  assert.deepEqual(
    [...peerDependencies].filter((name) => !BUNDLE_EXTERNALS.includes(name)),
    [],
    'BUNDLE_EXTERNALS must list every framework peer dependency',
  );
});
