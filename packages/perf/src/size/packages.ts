import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';

import {readSdkPackageDirectories} from '../../../../scripts/sdk-packages.mjs';
import {WORKSPACE_ROOT} from '../paths.ts';
import type {PackageSizeResult} from '../report-types.ts';

const run = promisify(execFile);

/**
 * SDK packages left out of the report. React Native is not a web or Node package, and
 * `report:size` does not build it because `@repo/perf` does not depend on it.
 */
const UNMEASURED = new Set(['@qrcodesdk/react-native']);

type PackResult = {
  name: string;
  version: string;
  size: number;
  unpackedSize: number;
  entryCount: number;
};

/** Directories that `npm publish` packs, following each package's `publishConfig.directory`. */
async function readPublishedDirectories(): Promise<string[]> {
  const directories: string[] = [];
  for (const [name, directory] of await readSdkPackageDirectories(WORKSPACE_ROOT)) {
    if (UNMEASURED.has(name)) continue;
    const manifest = JSON.parse(
      await readFile(path.join(WORKSPACE_ROOT, directory, 'package.json'), 'utf8'),
    ) as {publishConfig?: {directory?: string}};
    directories.push(path.posix.join(directory, manifest.publishConfig?.directory ?? '.'));
  }
  return directories;
}

/** Measures the published package size of every QRCodeSDK package, without packing to disk. */
export async function measurePackages(): Promise<PackageSizeResult[]> {
  return Promise.all(
    (await readPublishedDirectories()).map(async (directory) => {
      const {stdout} = await run('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
        cwd: path.join(WORKSPACE_ROOT, directory),
        maxBuffer: 16 * 1024 * 1024,
      });
      const [result] = JSON.parse(stdout) as PackResult[];
      if (!result) throw new Error(`npm pack returned nothing for ${directory}`);
      return {
        name: result.name,
        version: result.version,
        packed: result.size,
        unpacked: result.unpackedSize,
        files: result.entryCount,
      };
    }),
  );
}
