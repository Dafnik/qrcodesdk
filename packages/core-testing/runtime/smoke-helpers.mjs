// Helpers for the installed-package smoke tests that run inside this repository. The core, node,
// and CLI smoke scripts are copied into a standalone consumer in CI and stay self-contained.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readdir} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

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
