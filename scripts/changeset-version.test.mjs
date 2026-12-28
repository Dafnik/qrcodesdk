// @ts-check
import assert from 'node:assert/strict';
import {execFile as execFileCallback} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {test} from 'node:test';
import {promisify} from 'node:util';

import {WORKSPACE_ROOT} from './sdk-packages.mjs';

// Runs the installed `changeset version` with this repository's configuration on made-up releases.
// It covers the `major` setting that patches/@changesets__config adds.

const execFile = promisify(execFileCallback);
const PIN = 'workspace:*';
const MINIMUM = 'workspace:^1.0.0';
const changesets = path.join(WORKSPACE_ROOT, 'node_modules/@changesets/cli/bin.js');

/**
 * @param {import('node:test').TestContext} t
 * @param {string} specifier Specifier of every SDK dependency.
 * @param {string} version Version of every package.
 * @param {Record<string, 'patch' | 'minor' | 'major'>} changes
 * @returns {Promise<Record<string, string>>} The new version and SDK dependencies of each package.
 */
async function versionPackages(t, specifier, version, changes) {
  const root = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-changesets-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  /** @param {string} file @param {unknown} content */
  const write = async (file, content) => {
    await mkdir(path.dirname(path.join(root, file)), {recursive: true});
    await writeFile(
      path.join(root, file),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
  };

  const config = JSON.parse(
    await readFile(path.join(WORKSPACE_ROOT, '.changeset/config.json'), 'utf8'),
  );
  // Commits and changelogs need a Git repository.
  await write('.changeset/config.json', {...config, changelog: false, commit: false, ignore: []});
  await write('package.json', {name: 'root', private: true});
  await write('pnpm-workspace.yaml', "packages:\n  - 'packages/*'\n");
  await write(
    '.changeset/change.md',
    `---\n${Object.entries(changes)
      .map(([name, type]) => `'@qrcodesdk/${name}': ${type}\n`)
      .join('')}---\n\nA change\n`,
  );
  const core = {'@qrcodesdk/core': specifier};
  const adapter = {dependencies: {'@qrcodesdk/browser': specifier, ...core}};
  /** @type {Record<string, object>} */
  const packages = {
    core: {},
    browser: {peerDependencies: core, devDependencies: {'@qrcodesdk/core': PIN}},
    react: adapter,
    vue: adapter,
  };
  for (const [name, fields] of Object.entries(packages)) {
    await write(`packages/${name}/package.json`, {name: `@qrcodesdk/${name}`, version, ...fields});
  }

  await execFile(process.execPath, [changesets, 'version'], {cwd: root});

  /** @type {Record<string, string>} */
  const result = {};
  for (const name of Object.keys(packages)) {
    const manifest = JSON.parse(
      await readFile(path.join(root, 'packages', name, 'package.json'), 'utf8'),
    );
    const specifiers = Object.values({...manifest.dependencies, ...manifest.peerDependencies});
    result[name] = [manifest.version, ...specifiers].join(' ');
  }
  return result;
}

test('releases every dependent of a pinned package', async (t) => {
  assert.deepEqual(await versionPackages(t, PIN, '0.0.6', {core: 'patch'}), {
    core: '0.0.7',
    browser: `0.0.7 ${PIN}`,
    react: `0.0.7 ${PIN} ${PIN}`,
    vue: `0.0.7 ${PIN} ${PIN}`,
  });
  assert.deepEqual(await versionPackages(t, PIN, '0.0.6', {browser: 'minor'}), {
    core: '0.0.6',
    browser: `0.1.0 ${PIN}`,
    react: `0.0.7 ${PIN} ${PIN}`,
    vue: `0.0.7 ${PIN} ${PIN}`,
  });
});

test('releases no dependent whose minimum still fits', async (t) => {
  for (const [type, version] of /** @type {const} */ ([
    ['patch', '1.0.1'],
    ['minor', '1.1.0'],
  ])) {
    assert.deepEqual(await versionPackages(t, MINIMUM, '1.0.0', {core: type}), {
      core: version,
      browser: `1.0.0 ${MINIMUM}`,
      react: `1.0.0 ${MINIMUM} ${MINIMUM}`,
      vue: `1.0.0 ${MINIMUM} ${MINIMUM}`,
    });
  }
});

test('keeps the minimums of packages that are released together', async (t) => {
  assert.deepEqual(
    await versionPackages(t, MINIMUM, '1.0.0', {core: 'minor', browser: 'minor', react: 'patch'}),
    {
      core: '1.1.0',
      browser: `1.1.0 ${MINIMUM}`,
      react: `1.0.1 ${MINIMUM} ${MINIMUM}`,
      vue: `1.0.0 ${MINIMUM} ${MINIMUM}`,
    },
  );
});

test('moves dependents to a new major version', async (t) => {
  // DEVELOPMENT.md tells maintainers to add the major changeset of the peer dependent themselves.
  assert.deepEqual(await versionPackages(t, MINIMUM, '1.0.0', {core: 'major', browser: 'major'}), {
    core: '2.0.0',
    browser: '2.0.0 workspace:^2.0.0',
    react: '1.0.1 workspace:^2.0.0 workspace:^2.0.0',
    vue: '1.0.1 workspace:^2.0.0 workspace:^2.0.0',
  });
});
