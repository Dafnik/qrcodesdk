// @ts-check
import assert from 'node:assert/strict';
import {test} from 'node:test';

import {checkSdkDependencies, publishedRange} from './dependency-ranges.mjs';

/** @typedef {import('./dependency-ranges.mjs').SdkManifest} SdkManifest */
/** @typedef {{version: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string>}} Fields */

/** @param {Record<string, string>} [dependencies] */
const scoped = (dependencies = {}) =>
  Object.fromEntries(
    Object.entries(dependencies).map(([name, specifier]) => [`@qrcodesdk/${name}`, specifier]),
  );

/**
 * Checks `name` in a workspace of made-up versions, packed like pnpm does it.
 *
 * @param {string} name
 * @param {Record<string, Fields>} packages
 * @param {Partial<Fields>} [packedFields] Differences in the packed manifest.
 */
function check(name, packages, packedFields = {}) {
  /** @type {Map<string, SdkManifest>} */
  const workspace = new Map(
    Object.entries(packages).map(([key, {version, dependencies, peerDependencies}]) => [
      `@qrcodesdk/${key}`,
      {
        name: `@qrcodesdk/${key}`,
        version,
        dependencies: scoped(dependencies),
        peerDependencies: scoped(peerDependencies),
      },
    ]),
  );
  const manifest = workspace.get(`@qrcodesdk/${name}`);
  assert.ok(manifest);
  /** @param {Record<string, string>} [dependencies] */
  const pack = (dependencies = {}) =>
    Object.fromEntries(
      Object.entries(dependencies).map(([key, specifier]) => [
        key,
        publishedRange(specifier, workspace.get(key)?.version ?? '') ?? specifier,
      ]),
    );
  return checkSdkDependencies(
    manifest,
    {
      ...manifest,
      dependencies: {...pack(manifest.dependencies), ...scoped(packedFields.dependencies)},
      peerDependencies: {
        ...pack(manifest.peerDependencies),
        ...scoped(packedFields.peerDependencies),
      },
    },
    workspace,
  );
}

const pinned = {core: 'workspace:*'};
const ranged = {core: 'workspace:^1.0.0'};

test('publishes a pin as the workspace version and a minimum unchanged', () => {
  assert.equal(publishedRange('workspace:*', '0.0.6'), '0.0.6');
  assert.equal(publishedRange('workspace:^1.0.0', '1.4.2'), '^1.0.0');
  assert.equal(publishedRange('0.0.6', '0.0.7'), '0.0.6');
  for (const specifier of ['workspace:^', 'workspace:~', 'workspace:^1', '>=1.0.0', 'latest']) {
    assert.equal(publishedRange(specifier, '1.0.0'), undefined, specifier);
  }
});

test('accepts only pins below 1.0', () => {
  assert.deepEqual(
    check('browser', {
      core: {version: '0.0.6'},
      browser: {version: '0.0.6', peerDependencies: pinned},
    }),
    [],
  );
  assert.deepEqual(
    check('browser', {
      core: {version: '0.0.6'},
      browser: {version: '0.0.6', peerDependencies: {core: 'workspace:^0.0.6'}},
    }),
    ['@qrcodesdk/core must use workspace:* until it reaches 1.0, not workspace:^0.0.6'],
  );
});

test('accepts pins and older minimums at 1.0 and later', () => {
  for (const peerDependencies of [pinned, ranged, {core: 'workspace:^1.1.0'}]) {
    assert.deepEqual(
      check('browser', {core: {version: '1.1.0'}, browser: {version: '1.0.0', peerDependencies}}),
      [],
    );
  }
});

test('rejects a minimum that the workspace does not satisfy', () => {
  for (const [version, specifier] of [
    ['1.0.1', 'workspace:^1.1.0'],
    ['2.0.0', 'workspace:^1.0.0'],
  ]) {
    assert.deepEqual(
      check('browser', {
        core: {version: version ?? ''},
        browser: {version: '1.0.0', peerDependencies: {core: specifier ?? ''}},
      }),
      [`@qrcodesdk/core ${version} in the workspace does not satisfy ${specifier}`],
    );
  }
});

test('rejects specifiers without an explicit minimum or without the workspace protocol', () => {
  for (const core of ['workspace:^', 'workspace:1.0.0', '^1.0.0', '1.0.0', '*']) {
    assert.deepEqual(
      check('react-native', {
        core: {version: '1.0.0'},
        'react-native': {version: '1.0.0', dependencies: {core}},
      }),
      [`@qrcodesdk/core must use workspace:* or a minimum such as workspace:^1.0.0, not ${core}`],
    );
  }
});

test('rejects a tarball that raises or drops the declared minimum', () => {
  const packages = {
    core: {version: '1.1.0'},
    'react-native': {version: '1.0.0', dependencies: ranged},
  };
  assert.deepEqual(check('react-native', packages, {dependencies: {core: '^1.1.0'}}), [
    '@qrcodesdk/core must be published as ^1.0.0, not ^1.1.0',
  ]);
});

test('lets every adapter keep its own minimum', () => {
  const packages = {
    core: {version: '1.1.0'},
    browser: {version: '1.1.0', peerDependencies: {core: 'workspace:^1.1.0'}},
    react: {
      version: '1.1.0',
      dependencies: {browser: 'workspace:^1.1.0', core: 'workspace:^1.1.0'},
    },
    vue: {version: '1.0.0', dependencies: {browser: 'workspace:^1.0.0', ...ranged}},
  };
  assert.deepEqual(check('react', packages), []);
  assert.deepEqual(check('vue', packages), []);
});

test('accepts adapters that have not migrated next to packages that have', () => {
  const packages = {
    core: {version: '1.0.1'},
    browser: {version: '0.0.8', peerDependencies: ranged},
    react: {version: '0.0.8', dependencies: {browser: 'workspace:*', ...pinned}},
    vue: {version: '0.0.8', dependencies: {browser: 'workspace:*', ...ranged}},
  };
  assert.deepEqual(check('react', packages), []);
  assert.deepEqual(check('vue', packages), []);
});

test('rejects a Core range that the lowest allowed Browser version does not accept', () => {
  const raised = {
    core: {version: '1.1.0'},
    browser: {version: '1.1.0', peerDependencies: {core: 'workspace:^1.1.0'}},
    react: {version: '1.1.0', dependencies: {browser: 'workspace:^1.1.0', ...ranged}},
  };
  assert.deepEqual(check('react', raised), [
    '@qrcodesdk/core ^1.0.0 allows versions that @qrcodesdk/browser 1.1.0 rejects, which needs ^1.1.0',
  ]);

  const browserStillPinsCore = {
    core: {version: '1.0.1'},
    browser: {version: '0.0.8', peerDependencies: pinned},
    react: {version: '0.0.8', dependencies: {browser: 'workspace:*', ...ranged}},
  };
  assert.deepEqual(check('react', browserStillPinsCore), [
    '@qrcodesdk/core ^1.0.0 allows versions that @qrcodesdk/browser 0.0.8 rejects, which needs 1.0.1',
  ]);
});

test('rejects a pinned Core next to a Browser range', () => {
  assert.deepEqual(
    check('react', {
      core: {version: '1.0.0'},
      browser: {version: '1.0.0', peerDependencies: ranged},
      react: {version: '1.0.0', dependencies: {browser: 'workspace:^1.0.0', ...pinned}},
    }),
    [
      '@qrcodesdk/core must use a minimum too, because a newer @qrcodesdk/browser in ^1.0.0 can need a newer @qrcodesdk/core than 1.0.0',
    ],
  );
});
