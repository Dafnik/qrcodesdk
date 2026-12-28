// @ts-check
import assert from 'node:assert/strict';
import {execFile as execFileCallback} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {promisify} from 'node:util';

import {checkInstalledSdkPackages, selectSdkPackages} from './runtime-selection.mjs';

// Installs made-up releases with npm from a registry in this process. Nothing uses the network.

const execFile = promisify(execFileCallback);

/** @typedef {{version: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string>}} Fields */

/** @param {Record<string, string>} [dependencies] */
const scoped = (dependencies = {}) =>
  Object.fromEntries(
    Object.entries(dependencies).map(([name, range]) => [`@qrcodesdk/${name}`, range]),
  );

/** @param {import('node:test').TestContext} t */
async function createSandbox(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-installs-'));
  /** @type {Map<string, Map<string, {manifest: object; tarball: Buffer}>>} */
  const published = new Map();

  const server = createServer((request, response) => {
    const [name = '', version] = decodeURIComponent(request.url ?? '')
      .slice(1)
      .split('/-/');
    const versions = published.get(name);
    if (!versions) return response.writeHead(404).end('{}');
    if (version) return response.end(versions.get(version)?.tarball);
    const {host} = request.headers;
    return response.setHeader('content-type', 'application/json').end(
      JSON.stringify({
        name,
        'dist-tags': {latest: [...versions.keys()].at(-1)},
        versions: Object.fromEntries(
          [...versions].map(([key, {manifest, tarball}]) => [
            key,
            {
              ...manifest,
              dist: {
                tarball: `http://${host}/${name}/-/${key}`,
                integrity: `sha512-${createHash('sha512').update(tarball).digest('base64')}`,
              },
            },
          ]),
        ),
      }),
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  t.after(async () => {
    server.close();
    await rm(directory, {recursive: true, force: true});
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const npmOptions = [
    `--registry=http://127.0.0.1:${address.port}/`,
    `--cache=${path.join(directory, 'cache')}`,
    '--strict-peer-deps',
    '--no-update-notifier',
    '--no-audit',
    '--no-fund',
  ];

  /** Packs a package into a tarball. @param {string} name @param {Fields} fields */
  async function pack(name, {version, dependencies, peerDependencies}) {
    const manifest = {
      name: `@qrcodesdk/${name}`,
      version,
      dependencies: scoped(dependencies),
      peerDependencies: scoped(peerDependencies),
    };
    const source = path.join(directory, `${name}-${version}`);
    await mkdir(path.join(source, 'package'), {recursive: true});
    await writeFile(path.join(source, 'package/package.json'), JSON.stringify(manifest));
    const file = path.join(directory, `qrcodesdk-${name}-${version}.tgz`);
    await execFile('tar', ['-czf', file, '-C', source, 'package']);
    return {manifest, file};
  }

  /** @param {string} name @param {Fields} fields */
  async function publish(name, fields) {
    const {manifest, file} = await pack(name, fields);
    const versions = published.get(manifest.name) ?? new Map();
    versions.set(fields.version, {manifest, tarball: await readFile(file)});
    published.set(manifest.name, versions);
  }

  const app = path.join(directory, 'app');
  await mkdir(app);
  await writeFile(path.join(app, 'package.json'), '{"private":true}');

  /** Runs npm in the application. @param {string[]} arguments_ */
  const npm = (...arguments_) => execFile('npm', [...arguments_, ...npmOptions], {cwd: app});

  /** @returns {Promise<Record<string, {version: string; resolved?: string}>>} */
  async function readInstalled() {
    const lockfile = await readFile(path.join(app, 'node_modules/.package-lock.json'), 'utf8');
    return JSON.parse(lockfile).packages;
  }

  /** Lists every installed copy, such as `core 1.0.0`. */
  async function installed() {
    return Object.entries(await readInstalled())
      .map(([file, {version}]) => `${file.split('@qrcodesdk/').at(-1)} ${version}`)
      .sort();
  }

  return {app, pack, publish, npm, readInstalled, installed};
}

const core = {core: '^1.0.0'};
const adapter = {version: '1.0.0', dependencies: {browser: '^1.0.0', ...core}};

test('a lockfile refresh brings compatible releases to a published adapter', async (t) => {
  const {publish, npm, installed} = await createSandbox(t);
  await publish('core', {version: '1.0.0'});
  await publish('browser', {version: '1.0.0', peerDependencies: core});
  await publish('react', adapter);
  await npm('install', '@qrcodesdk/react');
  assert.deepEqual(await installed(), ['browser 1.0.0', 'core 1.0.0', 'react 1.0.0']);

  await publish('core', {version: '1.0.1'});
  await npm('install');
  assert.deepEqual(await installed(), ['browser 1.0.0', 'core 1.0.0', 'react 1.0.0']);
  await npm('update');
  assert.deepEqual(await installed(), ['browser 1.0.0', 'core 1.0.1', 'react 1.0.0']);

  await publish('browser', {version: '1.0.1', peerDependencies: core});
  await publish('core', {version: '1.1.0'});
  await npm('update');
  assert.deepEqual(await installed(), ['browser 1.0.1', 'core 1.1.0', 'react 1.0.0']);
});

test('adapters with different minimums share one copy of Core', async (t) => {
  const {publish, npm, installed} = await createSandbox(t);
  await publish('core', {version: '1.0.0'});
  await publish('browser', {version: '1.0.0', peerDependencies: core});
  await publish('vue', adapter);
  await npm('install', '@qrcodesdk/vue');

  await publish('core', {version: '1.1.0'});
  await publish('react', {
    version: '1.1.0',
    dependencies: {browser: '^1.0.0', core: '^1.1.0'},
  });
  await npm('install', '@qrcodesdk/react');
  assert.deepEqual(await installed(), ['browser 1.0.0', 'core 1.1.0', 'react 1.1.0', 'vue 1.0.0']);
});

test('pinned adapters install next to a Browser with a Core range', async (t) => {
  const {publish, npm, installed} = await createSandbox(t);
  await publish('core', {version: '1.0.0'});
  await publish('core', {version: '1.0.1'});
  await publish('browser', {version: '0.0.8', peerDependencies: core});
  await publish('react', {version: '0.0.8', dependencies: {browser: '0.0.8', core: '1.0.0'}});
  await npm('install', '@qrcodesdk/react');
  assert.deepEqual(await installed(), ['browser 0.0.8', 'core 1.0.0', 'react 0.0.8']);
});

test('the installed-package tests choose tarballs and published versions', async (t) => {
  const {app, pack, publish, npm, readInstalled} = await createSandbox(t);
  await publish('core', {version: '1.0.0'});
  await publish('core', {version: '1.0.1'});
  await publish('browser', {version: '1.0.0', peerDependencies: core});
  await publish('browser', {version: '1.0.1', peerDependencies: core});
  await publish('react', adapter);

  const candidates = {
    core: await pack('core', {version: '1.0.2'}),
    browser: await pack('browser', {version: '1.0.2', peerDependencies: core}),
    react: await pack('react', {...adapter, version: '1.0.1'}),
  };
  const tarballs = new Map(
    Object.values(candidates).map(({manifest, file}) => [manifest.name, file]),
  );

  /** @param {string} [names] @param {string} [published] */
  async function install(names, published) {
    const selection = selectSdkPackages({
      adapter: '@qrcodesdk/react',
      adapterDependencies: candidates.react.manifest.dependencies,
      tarballs,
      candidates: names,
      published,
    });
    await rm(path.join(app, 'node_modules'), {recursive: true, force: true});
    await npm('install', '--no-save', ...selection.specs);
    const installed = await readInstalled();
    assert.deepEqual(checkInstalledSdkPackages(installed, tarballs.keys(), selection), []);
    return [...tarballs.keys()].map((name) => installed[`node_modules/${name}`]?.version);
  }

  // Core, Browser, React.
  assert.deepEqual(await install(), ['1.0.2', '1.0.2', '1.0.1']);
  assert.deepEqual(await install('react', 'minimum'), ['1.0.0', '1.0.0', '1.0.1']);
  assert.deepEqual(await install('react', 'latest'), ['1.0.1', '1.0.1', '1.0.1']);
  assert.deepEqual(await install('core'), ['1.0.2', '1.0.1', '1.0.0']);
  assert.deepEqual(await install('browser'), ['1.0.1', '1.0.2', '1.0.0']);
});

test('the installed-package tests refuse a selection that tests nothing', () => {
  const options = {
    adapter: '@qrcodesdk/react',
    adapterDependencies: {},
    tarballs: new Map([
      ['@qrcodesdk/core', 'core.tgz'],
      ['@qrcodesdk/react', 'react.tgz'],
    ]),
  };
  for (const [candidates, published, message] of /** @type {const} */ ([
    ['browser', undefined, /Unknown candidate package/u],
    ['react', 'oldest', /must be "minimum" or "latest"/u],
    [undefined, 'minimum', /none is taken from npm/u],
    ['core', 'minimum', /Only a candidate/u],
    ['react', 'minimum', /does not declare a minimum/u],
  ])) {
    assert.throws(() => selectSdkPackages({...options, candidates, published}), message);
  }
});

test('the installed-package tests report a second copy and a wrong source', () => {
  const selection = {
    specs: [],
    candidates: new Set(['@qrcodesdk/core']),
    minimums: new Map([['@qrcodesdk/browser', '1.0.0']]),
  };
  const name = '@qrcodesdk/core';
  assert.deepEqual(
    checkInstalledSdkPackages(
      {
        'node_modules/@qrcodesdk/core': {version: '1.1.0', resolved: 'file:core.tgz'},
        'node_modules/@qrcodesdk/react/node_modules/@qrcodesdk/core': {version: '1.0.0'},
      },
      [name],
      selection,
    ),
    [
      'Expected one copy of @qrcodesdk/core, found 1.1.0 in node_modules/@qrcodesdk/core, 1.0.0 in node_modules/@qrcodesdk/react/node_modules/@qrcodesdk/core',
    ],
  );
  assert.deepEqual(
    checkInstalledSdkPackages(
      {
        'node_modules/@qrcodesdk/core': {version: '1.0.0', resolved: 'https://registry/core.tgz'},
        'node_modules/@qrcodesdk/browser': {version: '1.0.1', resolved: 'https://registry/b.tgz'},
      },
      [name, '@qrcodesdk/browser'],
      selection,
    ),
    [
      'Expected @qrcodesdk/core from its tarball, found https://registry/core.tgz',
      'Expected @qrcodesdk/browser 1.0.0, found 1.0.1',
    ],
  );
});
