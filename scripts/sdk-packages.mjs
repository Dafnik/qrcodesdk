// @ts-check
import {existsSync} from 'node:fs';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';

export const SDK_SCOPE = '@qrcodesdk/';

/** Root of this workspace. */
export const WORKSPACE_ROOT = path.resolve(import.meta.dirname, '..');

/** Arguments of `pnpm` that pack an SDK package the way it is published. */
export const PACK_ARGUMENTS = [
  'pack',
  `--config.pnpmfile=${path.join(WORKSPACE_ROOT, 'scripts/pack-hooks.mjs')}`,
];

/**
 * Finds the published SDK packages: every `packages/*` workspace named `@qrcodesdk/*`.
 *
 * @param {string} [root] Workspace root.
 * @returns {Promise<Map<string, string>>} Package names mapped to their workspace-relative POSIX
 *   directories, sorted by name.
 */
export async function readSdkPackageDirectories(root = WORKSPACE_ROOT) {
  /** @type {[string, string][]} */
  const packages = [];
  for (const entry of await readdir(path.join(root, 'packages'), {withFileTypes: true})) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(root, 'packages', entry.name, 'package.json');
    if (!existsSync(manifestPath)) continue;
    /** @type {{name?: string}} */
    const {name} = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (name?.startsWith(SDK_SCOPE)) packages.push([name, path.posix.join('packages', entry.name)]);
  }
  return new Map(packages.sort(([a], [b]) => a.localeCompare(b)));
}
