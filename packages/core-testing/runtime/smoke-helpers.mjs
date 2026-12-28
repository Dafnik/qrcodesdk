// Helpers for the installed-package smoke tests that run inside this repository. The core, node,
// and CLI smoke scripts are copied into a standalone consumer in CI and stay self-contained.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import {checkInstalledSdkPackages, selectSdkPackages} from '../../../scripts/runtime-selection.mjs';
import {SDK_SCOPE} from '../../../scripts/sdk-packages.mjs';

export function logSuccess(message) {
  globalThis.console.log(`  ✓ ${message}`);
}

/**
 * Lists the versions that have a fixture directory named `<name>-<version>`, such as
 * `react-19` or `react-native-0.79`, grouped by name.
 *
 * @returns {Promise<Map<string, Set<string>>>}
 */
export async function readFixtureVersions(fixturesDirectory) {
  const versions = new Map();
  for (const entry of await readdir(fixturesDirectory, {withFileTypes: true})) {
    const match = entry.isDirectory() && /^(.+)-(\d[\w.]*)$/u.exec(entry.name);
    if (!match) continue;
    const [, name, version] = match;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  }
  return versions;
}

/** Finds exactly one packed tarball of each `@qrcodesdk/<name>` package in `directory`. */
export async function findTarballs(directory, packageNames) {
  const entries = await readdir(directory);
  return packageNames.map((packageName) => {
    const prefix = `qrcodesdk-${packageName}-`;
    const matches = entries.filter(
      (entry) =>
        entry.startsWith(prefix) &&
        /^\d/u.test(entry.slice(prefix.length)) &&
        entry.endsWith('.tgz'),
    );
    assert.equal(
      matches.length,
      1,
      `Expected exactly one ${packageName} tarball in ${directory}, found ${matches.length}`,
    );
    return path.join(directory, matches[0]);
  });
}

/**
 * Selects the SDK packages to install for an adapter, the last of `packageNames`. By default all of
 * them come from the tarballs in `directory`. `candidates` (`QRCODESDK_CANDIDATES`) and `published`
 * (`QRCODESDK_PUBLISHED`) take some of them from npm instead, see
 * `packages/browser/runtime/README.md`.
 */
export async function selectSdkInstall(directory, packageNames, {candidates, published}) {
  const tarballs = await findTarballs(directory, packageNames);
  const manifest = await run('tar', ['-xOf', tarballs.at(-1), 'package/package.json'], {
    capture: true,
  });
  const {dependencies} = JSON.parse(manifest);
  const names = packageNames.map((name) => `${SDK_SCOPE}${name}`);
  const selection = selectSdkPackages({
    adapter: names.at(-1),
    adapterDependencies: dependencies,
    tarballs: new Map(names.map((name, index) => [name, tarballs[index]])),
    candidates: candidates || undefined,
    published: published || undefined,
  });
  return {...selection, names, tarballs, isDefault: !candidates};
}

/** Checks that npm installed one copy of each package that `selectSdkInstall()` selected. */
export async function assertSdkInstall(consumerDirectory, selection) {
  const lockfile = path.join(consumerDirectory, 'node_modules', '.package-lock.json');
  const {packages} = JSON.parse(await readFile(lockfile, 'utf8'));
  assert.deepEqual(checkInstalledSdkPackages(packages, selection.names, selection), []);
  for (const name of selection.names) {
    const [, {version}] = Object.entries(packages).find(([directory]) =>
      directory.endsWith(`node_modules/${name}`),
    );
    const source = selection.candidates.has(name) ? 'its tarball' : 'npm';
    logSuccess(`installed one copy of ${name} ${version} from ${source}`);
  }
}

/**
 * Runs a command with `CI=true` and resolves once it exits and its output streams close. With
 * `capture`, it resolves to the command's standard output instead of printing it.
 *
 * @param {string} command
 * @param {readonly string[]} arguments_
 * @param {{cwd?: string, env?: Record<string, string>, capture?: boolean}} [options]
 * @returns {Promise<string>}
 */
export function run(command, arguments_, {cwd, env, capture = false} = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, arguments_, {
      cwd,
      env: {...process.env, CI: 'true', ...env},
      stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    });
    let output = '';
    child.stdout?.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve(output);
        return;
      }
      reject(
        new Error(
          `${command} ${arguments_.join(' ')} failed with ${
            signal ? `signal ${signal}` : `exit code ${code}`
          }${output ? `\n${output}` : ''}`,
        ),
      );
    });
  });
}
