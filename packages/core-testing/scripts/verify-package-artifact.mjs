import assert from 'node:assert/strict';
import {execFile as execFileCallback} from 'node:child_process';
import {existsSync} from 'node:fs';
import {cp, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {gunzipSync} from 'node:zlib';

import {checkSdkDependencies} from '../../../scripts/dependency-ranges.mjs';
import {
  SDK_SCOPE,
  WORKSPACE_ROOT,
  readSdkPackageDirectories,
} from '../../../scripts/sdk-packages.mjs';

const execFile = promisify(execFileCallback);
const packageDirectory = process.cwd();
// Web framework adapters build on the browser package.
const webFrameworkAdapterPolicy = {
  dependencies: ['@qrcodesdk/browser', '@qrcodesdk/core'],
};
const sdkDependencyPolicy = {
  '@qrcodesdk/core': {},
  '@qrcodesdk/angular': webFrameworkAdapterPolicy,
  '@qrcodesdk/browser': {
    peerDependencies: ['@qrcodesdk/core'],
  },
  '@qrcodesdk/cli': {
    dependencies: ['@qrcodesdk/core', '@qrcodesdk/node'],
  },
  '@qrcodesdk/node': {
    peerDependencies: ['@qrcodesdk/core'],
  },
  '@qrcodesdk/react': webFrameworkAdapterPolicy,
  '@qrcodesdk/react-native': {
    dependencies: ['@qrcodesdk/core'],
  },
  '@qrcodesdk/solid': webFrameworkAdapterPolicy,
  '@qrcodesdk/svelte': webFrameworkAdapterPolicy,
  '@qrcodesdk/vue': webFrameworkAdapterPolicy,
};

async function readManifest(directory = packageDirectory) {
  return JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
}

const manifest = await readManifest();
const onlyFor = (name) => ({skip: manifest.name === name ? false : `only applies to ${name}`});

/** Imports the built module of a subpath export of the tested package. */
function importExport(subpath, directory = packageDirectory) {
  return import(pathToFileURL(path.join(directory, manifest.exports[subpath])).href);
}

/** Resolves the built file of a subpath export of the tested package. */
function exportFile(subpath) {
  return path.resolve(packageDirectory, manifest.exports[subpath]);
}

/**
 * Collects every module that the given built entries load through relative static imports.
 * `inspect` runs once per module with its file name and source.
 */
async function collectImportGraph(entries, inspect = () => {}) {
  const visited = new Set();
  async function visit(file) {
    if (visited.has(file)) return;
    visited.add(file);
    const source = await readFile(file, 'utf8');
    inspect(file, source);
    for (const match of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+\.mjs)['"]/g)) {
      if (match[1].startsWith('.')) await visit(path.resolve(path.dirname(file), match[1]));
    }
  }
  for (const entry of entries) await visit(entry);
  return visited;
}

const sharedRootExports = {
  '@qrcodesdk/core': {
    './matrix': ['qrcode', 'QRCodeBuilder', 'QR_CODE_MODULE_ROLES'],
    './svg': ['QRCodeSVGRenderer', 'svgCenterImage'],
    './text': ['QRCodeTextRenderer'],
    './error': ['QRCodeError', 'QR_CODE_ERROR_CODES'],
  },
  '@qrcodesdk/browser': {
    './canvas': ['QRCodeCanvasRenderer', 'canvasCenterImage'],
    './download': ['QRCodeDownloadImageRenderer', 'QRCodeDownloadSVGRenderer'],
    './gif': ['QRCodeGIFImageRenderer'],
    './jpeg': ['QRCodeJPEGImageRenderer'],
    './png': ['QRCodePNGImageRenderer'],
    './webp': ['QRCodeWebPImageRenderer'],
  },
};

test(
  'runtime subpaths share the root exports',
  {skip: manifest.name in sharedRootExports ? false : 'no shared runtime subpaths'},
  async () => {
    const root = await importExport('.');
    for (const [subpath, names] of Object.entries(sharedRootExports[manifest.name])) {
      const module = await importExport(subpath);
      for (const name of names) {
        assert.ok(root[name], `${manifest.name} must export ${name}`);
        assert.equal(module[name], root[name], `${manifest.name}${subpath} must share ${name}`);
      }
    }
  },
);

test(
  'core exports style factories, internal drawing helpers, and encoders',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const style = await importExport('./style');
    const internal = await importExport('./internal');
    for (const name of ['rounded', 'circle', 'customShape', 'diagonal', 'finder', 'alignment']) {
      assert.equal(typeof style[name], 'function');
    }
    for (const name of [
      'ɵcreateQRCodeCenterImagePlacement',
      'ɵcreateQRCodeStyler',
      'ɵcreateStoredCenterImage',
      'ɵresolveStoredCenterImage',
      'ɵtoQRCodePathData',
    ]) {
      assert.equal(typeof internal[name], 'function');
    }
    const gif = await importExport('./internal/gif');
    const jpeg = await importExport('./internal/jpeg');
    const webp = await importExport('./internal/webp');
    assert.equal(typeof gif.ɵcreateGIFEncoder, 'function');
    assert.equal(typeof jpeg.ɵcreateJPEGEncoder, 'function');
    assert.equal(typeof webp.ɵencodeWebP, 'function');
    const raster = await importExport('./internal/raster');
    const zlib = await importExport('./internal/zlib');
    for (const name of ['ɵcreateRasterCenterImage', 'ɵcreateRGBARenderer', 'ɵencodePNG']) {
      assert.equal(typeof raster[name], 'function');
    }
    assert.equal(typeof zlib.ɵzlibDeflate, 'function');
    assert.equal(typeof zlib.ɵzlibInflate, 'function');
  },
);

test(
  'core declarations hide the geometry of a drawing layer',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const dist = path.join(packageDirectory, 'dist');
    const files = (await readdir(dist, {recursive: true})).filter((name) =>
      name.endsWith('.d.mts'),
    );
    const layers = [];
    for (const file of files) {
      const source = await readFile(path.join(dist, file), 'utf8');
      const declarations = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/gu, '');
      assert.doesNotMatch(
        declarations,
        /\b(?:rects|tiles|fractional)\b/u,
        `${file} must not show the geometry of a drawing layer`,
      );
      for (const [, body] of declarations.matchAll(/type QRCodeDrawingLayer = \{([^}]*)\}/gu)) {
        layers.push(body.trim());
      }
    }
    // Any other field needs `@internal`, unless renderer packages may rely on it during 1.x.
    assert.deepEqual(layers, ['readonly color: QRCodeColor;']);
  },
);

test(
  'core publishes the automatic segmenter independently of default generation',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const root = await importExport('.');
    const {automaticSegmenter} = await importExport('./segmenter');
    assert.equal(typeof automaticSegmenter, 'function');
    assert.equal(root.automaticSegmenter, undefined);
    const payload = 'ABCD12345678901234567890abcd';
    assert.equal(root.qrcode(payload).mode('auto').matrix().width, 29);
    assert.equal(
      root.qrcode(payload).mode('auto').segmenter(automaticSegmenter).matrix().width,
      25,
    );

    const loaded = await collectImportGraph(['.', './matrix'].map(exportFile));
    assert.equal(
      loaded.has(exportFile('./segmenter')),
      false,
      'default entries must not load the optimizer',
    );
  },
);

test(
  'core publishes the Kanji table independently of every other entry',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const root = await importExport('.');
    const {automaticSegmenter} = await importExport('./segmenter');
    const {kanji} = await importExport('./kanji');
    assert.equal(root.kanji, undefined);
    assert.equal(root.qrcode('点茗').mode('kanji').kanji(kanji).matrix().width, 21);
    assert.equal(root.qrcode('東京タワー123').segmenter(automaticSegmenter).matrix().width, 25);
    assert.equal(
      root.qrcode('東京タワー123').segmenter(automaticSegmenter).kanji(kanji).matrix().width,
      21,
    );

    // The first characters of the generated table identify the chunk that contains it.
    const tableSource = await readFile(path.join(packageDirectory, 'src/kanji/table.ts'), 'utf8');
    const tablePrefix = /'(.{32})/u.exec(tableSource)[1];
    const entries = Object.entries(manifest.exports)
      .filter(([entry, target]) => entry !== './kanji' && target.endsWith('.mjs'))
      .map(([entry]) => exportFile(entry));
    await collectImportGraph(entries, (file, source) => {
      assert.equal(source.includes(tablePrefix), false, `${file} must not contain the Kanji table`);
    });
  },
);

test(
  'core publishes rMQR codes independently of default generation',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const root = await importExport('.');
    const {rMQR} = await importExport('./rmqr');
    assert.equal(root.rMQR, undefined);
    const matrix = root
      .qrcode('rMQR')
      .options({symbol: rMQR({version: 'R7'})})
      .matrix();
    assert.deepEqual([matrix.width, matrix.height], [43, 7]);

    const loaded = await collectImportGraph(
      ['.', './matrix', './micro', './svg', './style'].map(exportFile),
    );
    assert.equal(
      loaded.has(exportFile('./rmqr')),
      false,
      'other entries must not load the rMQR encoder',
    );
  },
);

test(
  'core publishes structured append independently of default generation',
  onlyFor('@qrcodesdk/core'),
  async () => {
    const root = await importExport('.');
    const {structuredAppend} = await importExport('./structured-append');
    assert.equal(root.structuredAppend, undefined);
    const parts = structuredAppend('structured append', {symbols: 2});
    assert.deepEqual(
      parts.map((part) => part.payload),
      ['structure', 'd append'],
    );
    for (const part of parts) {
      assert.equal(root.qrcode(part.payload).options(part.matrix).matrix().width, 21);
    }

    const loaded = await collectImportGraph(
      ['.', './matrix', './micro', './rmqr', './svg', './style'].map(exportFile),
    );
    assert.equal(
      loaded.has(exportFile('./structured-append')),
      false,
      'other entries must not load structured append',
    );
  },
);

test('alternative symbols work across copies of core', onlyFor('@qrcodesdk/core'), async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-core-copy-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await cp(path.join(packageDirectory, 'dist'), path.join(directory, 'dist'), {recursive: true});

  const {qrcode} = await importExport('./matrix');
  const {microQR} = await importExport('./micro', directory);
  const {rMQR} = await importExport('./rmqr', directory);
  const {structuredAppend} = await importExport('./structured-append', directory);

  const micro = qrcode('123')
    .options({symbol: microQR({version: 'M2'})})
    .matrix();
  const rectangular = qrcode('123')
    .options({symbol: rMQR({version: 'R7x43'})})
    .matrix();
  assert.deepEqual([micro.width, micro.height], [13, 13]);
  assert.deepEqual([rectangular.width, rectangular.height], [43, 7]);
  for (const part of structuredAppend('123456', {symbols: 2})) {
    assert.equal(qrcode(part.payload).options(part.matrix).matrix().width, 21);
  }
});

test(
  'center images from another copy of core are rejected',
  onlyFor('@qrcodesdk/core'),
  async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-core-copy-'));
    t.after(() => rm(directory, {recursive: true, force: true}));
    await cp(path.join(packageDirectory, 'dist'), path.join(directory, 'dist'), {recursive: true});

    const {QRCodeSVGRenderer} = await importExport('./svg');
    const {svgCenterImage} = await importExport('./svg', directory);

    assert.throws(
      () => QRCodeSVGRenderer({centerImage: svgCenterImage('data:image/png;base64,a')}),
      {
        code: 'INVALID_OPTIONS',
      },
    );
  },
);

test('React publishes a client entry', onlyFor('@qrcodesdk/react'), async () => {
  const entry = await readFile(exportFile('.'), 'utf8');
  assert.match(entry, /^['"]use client['"];?/);
  const declarations = await readFile(exportFile('.').replace(/\.mjs$/u, '.d.mts'), 'utf8');
  assert.doesNotMatch(declarations, /^\s*['"]use client['"]/u);
});

test('React publishes server-safe entries', onlyFor('@qrcodesdk/react'), async () => {
  for (const subpath of ['./payload', './style']) {
    const packageImports = new Set();
    await collectImportGraph([exportFile(subpath)], (file, source) => {
      assert.doesNotMatch(source, /['"]use client['"]/u, `${file} must not be client code`);
      // The import graph follows only static imports.
      assert.doesNotMatch(source, /\bimport\s*\(/u, `${file} must not import dynamically`);
      for (const [, name] of source.matchAll(/(?:from\s*|import\s*)['"]([^'".][^'"]*)['"]/gu)) {
        packageImports.add(name);
      }
    });
    assert.deepEqual(
      [...packageImports],
      [`@qrcodesdk/core${subpath.slice(1)}`],
      `${subpath} must load nothing but its Core entry`,
    );
  }

  const payload = await importExport('./payload');
  assert.equal(
    payload.wifiPayload({ssid: 'Office', password: 'secret'}),
    'WIFI:T:WPA;S:Office;P:secret;;',
  );
  // `finder()` and `alignment()` return functions, which cannot cross the server-client boundary.
  const style = await importExport('./style');
  assert.deepEqual(Object.keys(style).sort(), ['circle', 'customShape', 'diagonal', 'rounded']);
});

// Web framework adapters re-export the same core and browser API from their source entry.
const webFrameworkAdapters = Object.keys(sdkDependencyPolicy).filter((name) =>
  sdkDependencyPolicy[name].dependencies?.includes('@qrcodesdk/browser'),
);
const frameworkAdapters = [...webFrameworkAdapters, '@qrcodesdk/react-native'];
// Source entry conventions: Angular's `public-api.ts`, SvelteKit's `lib/index.ts`, otherwise
// `index.ts`. The root turbo.json lists the same paths as `test` inputs.
const sourceEntryCandidates = ['src/public-api.ts', 'src/lib/index.ts', 'src/index.ts'];

/** Finds the workspace-relative source entry of an SDK package. */
function findSourceEntry(sdkPackages, name) {
  const directory = sdkPackages.get(name);
  assert.ok(directory, `${name} must be a workspace package`);
  const entry = sourceEntryCandidates
    .map((candidate) => path.posix.join(directory, candidate))
    .find((candidate) => existsSync(path.join(WORKSPACE_ROOT, candidate)));
  assert.ok(entry, `${name} must have one of ${sourceEntryCandidates.join(', ')}`);
  return entry;
}

/** Lists the names, including type names, that an entry re-exports from SDK packages. */
async function readSdkReexports(entry) {
  const source = await readFile(path.join(WORKSPACE_ROOT, entry), 'utf8');
  assert.doesNotMatch(
    source,
    /export\s+(?:type\s+)?\*[^;]*from\s*['"]@qrcodesdk\//u,
    `${entry} must list its SDK re-exports by name`,
  );
  return listReexports(source, '@qrcodesdk/');
}

/** Lists the names that a source re-exports by name from modules whose specifier has a prefix. */
function listReexports(source, prefix) {
  const names = [];
  for (const [, list, specifier] of source.matchAll(
    /export\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/gu,
  )) {
    if (!specifier.startsWith(prefix)) continue;
    for (const item of list.split(',')) {
      const name = item
        .trim()
        .replace(/^type\s+/u, '')
        .split(/\s+as\s+/u)
        .at(-1);
      if (name) names.push(name);
    }
  }
  return names.sort();
}

test(
  'web framework adapters re-export the same core and browser API',
  {skip: webFrameworkAdapters.includes(manifest.name) ? false : 'not a web framework adapter'},
  async () => {
    const sdkPackages = await readSdkPackageDirectories();
    const own = await readSdkReexports(findSourceEntry(sdkPackages, manifest.name));
    assert.ok(own.length > 0, `${manifest.name} must re-export the SDK API`);
    for (const name of webFrameworkAdapters) {
      assert.deepEqual(
        own,
        await readSdkReexports(findSourceEntry(sdkPackages, name)),
        `${manifest.name} and ${name} must re-export the same SDK names`,
      );
    }
  },
);

// Each web framework adapter defines these types itself, so the comparison above leaves them out.
const componentOptionTypes = [
  'QRCodeCanvasOptions',
  'QRCodeGIFImageOptions',
  'QRCodeJPEGImageOptions',
  'QRCodePNGImageOptions',
  'QRCodeSVGOptions',
  'QRCodeWebPImageOptions',
];

test(
  'web framework adapters export the same component option types',
  {skip: webFrameworkAdapters.includes(manifest.name) ? false : 'not a web framework adapter'},
  async () => {
    const entry = findSourceEntry(await readSdkPackageDirectories(), manifest.name);
    const source = await readFile(path.join(WORKSPACE_ROOT, entry), 'utf8');
    assert.deepEqual(
      listReexports(source, './').filter((name) => name.endsWith('Options')),
      componentOptionTypes,
      `${manifest.name} must export the options type of every component`,
    );
  },
);

test('the SDK dependency policy covers every SDK package', async () => {
  const sdkPackages = await readSdkPackageDirectories();
  assert.deepEqual(
    Object.keys(sdkDependencyPolicy).sort(),
    [...sdkPackages.keys()],
    'sdkDependencyPolicy must list exactly the @qrcodesdk packages in packages/*',
  );
});

function readTarEntries(gzippedTarball) {
  const tarball = gunzipSync(gzippedTarball);
  const entries = new Map();

  for (let offset = 0; offset + 512 <= tarball.length;) {
    const header = tarball.subarray(offset, offset + 512);
    if (header.every((value) => value === 0)) break;

    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/u, '');
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/u, '');
    const modeText = header.subarray(100, 108).toString('ascii').replace(/\0.*$/u, '').trim();
    const sizeText = header.subarray(124, 136).toString('ascii').replace(/\0.*$/u, '').trim();
    const mode = Number.parseInt(modeText || '0', 8);
    const size = Number.parseInt(sizeText || '0', 8);
    const entryName = prefix ? `${prefix}/${name}` : name;
    const dataOffset = offset + 512;

    entries.set(entryName, {
      data: tarball.subarray(dataOffset, dataOffset + size),
      mode,
    });
    offset = dataOffset + Math.ceil(size / 512) * 512;
  }

  return entries;
}

function collectStringTargets(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStringTargets);
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(collectStringTargets);
  }
  return [];
}

function assertTargetExists(entries, packageName, field, target) {
  const entryName = `package/${target.replace(/^\.\//u, '')}`;
  assert.equal(
    entries.has(entryName),
    true,
    `${packageName} ${field} target must exist in the tarball: ${target}`,
  );
  return entries.get(entryName);
}

function collectQRCodeSdkDependencies(packageJson, field) {
  return Object.fromEntries(
    Object.entries(packageJson[field] ?? {}).filter(([name]) => name.startsWith(SDK_SCOPE)),
  );
}

test('packed package contains every declared entrypoint', async () => {
  const packDirectory = await mkdtemp(path.join(tmpdir(), 'qrcodesdk-package-artifact-'));
  const tarballPath = path.join(packDirectory, 'package.tgz');

  try {
    await execFile('pnpm', ['pack', '--out', tarballPath], {cwd: packageDirectory});

    const entries = readTarEntries(await readFile(tarballPath));
    const packageJsonEntry = entries.get('package/package.json');
    assert.ok(packageJsonEntry, 'Packed artifact must contain package/package.json');

    const packageJson = JSON.parse(packageJsonEntry.data.toString('utf8'));

    // Private workspace packages are not on npm. Source maps may still quote imports of them.
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      assert.deepEqual(
        Object.keys(packageJson[field] ?? {}).filter((name) => name.startsWith('@repo/')),
        [],
        `${packageJson.name} must not publish private @repo packages in ${field}`,
      );
    }
    for (const [name, {data}] of entries) {
      if (!/\.(?:[cm]?[jt]sx?|svelte)$/u.test(name)) continue;
      assert.equal(
        data.includes('@repo/'),
        false,
        `${packageJson.name} must not refer to a private @repo package in ${name}`,
      );
    }

    if (packageJson.name !== '@qrcodesdk/core') {
      for (const [name, {data}] of entries) {
        if (!/\.d\.[cm]?ts$/u.test(name)) continue;
        assert.equal(
          data.includes('@qrcodesdk/core/internal'),
          false,
          `${packageJson.name} must not refer to internal Core exports in ${name}`,
        );
      }
    }

    if (frameworkAdapters.includes(packageJson.name)) {
      const sources = [...entries]
        .filter(([name]) => name.endsWith('.map'))
        .flatMap(([, {data}]) => JSON.parse(data.toString('utf8')).sources);
      assert.ok(
        sources.some((source) => source.endsWith('component-options/src/component-options.ts')),
        `${packageJson.name} source maps must lead to the source of the shared component options`,
      );
    }

    if (packageJson.bin === undefined) {
      const exportTargets = collectStringTargets(packageJson.exports);
      assert.ok(
        exportTargets.length > 0,
        `${packageJson.name} must declare at least one export target`,
      );
      assert.ok(
        typeof packageJson.types === 'string' || typeof packageJson.typings === 'string',
        `${packageJson.name} must declare a type declaration target`,
      );
    } else {
      assert.ok(
        collectStringTargets(packageJson.bin).length > 0,
        `${packageJson.name} must declare at least one bin target`,
      );
    }

    for (const field of ['exports', 'module', 'types', 'typings']) {
      for (const target of collectStringTargets(packageJson[field])) {
        assertTargetExists(entries, packageJson.name, field, target);
      }
    }

    for (const target of collectStringTargets(packageJson.bin)) {
      const entry = assertTargetExists(entries, packageJson.name, 'bin', target);
      assert.notEqual(
        entry.mode & 0o111,
        0,
        `${packageJson.name} bin target must be executable: ${target}`,
      );
    }

    const expectedPolicy = sdkDependencyPolicy[packageJson.name];
    assert.ok(expectedPolicy, `${packageJson.name} must declare an SDK dependency policy`);
    const sdkPackages = await readSdkPackageDirectories();
    for (const field of ['dependencies', 'peerDependencies']) {
      const expectedDependencies = expectedPolicy[field] ?? [];
      assert.deepEqual(
        Object.keys(collectQRCodeSdkDependencies(packageJson, field)).sort(),
        expectedDependencies,
        `${packageJson.name} must publish its SDK ${field}`,
      );
    }
    const workspace = new Map();
    for (const [name, directory] of sdkPackages) {
      workspace.set(name, await readManifest(path.join(WORKSPACE_ROOT, directory)));
    }
    assert.deepEqual(
      checkSdkDependencies(manifest, packageJson, workspace),
      [],
      `${packageJson.name} must declare its SDK dependencies as specs/independent-releases.md says`,
    );
  } finally {
    await rm(packDirectory, {recursive: true, force: true});
  }
});
