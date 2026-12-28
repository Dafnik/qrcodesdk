import assert from 'node:assert/strict';
import {Buffer} from 'node:buffer';
import {createReadStream} from 'node:fs';
import {copyFile, cp, mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

import {
  assertSdkInstall,
  logSuccess,
  readFixtureVersions,
  run,
  selectSdkInstall,
} from '../../core-testing/runtime/smoke-helpers.mjs';

const framework = process.env['QRCODESDK_FRAMEWORK'];
const frameworkVersion = process.env['QRCODESDK_FRAMEWORK_VERSION'];
const packageDirectory = process.env['QRCODESDK_PACKAGES'];
const runtimeDirectory = path.dirname(fileURLToPath(import.meta.url));
const fixturesDirectory = path.join(runtimeDirectory, 'fixtures');
// Every `<framework>-<version>` fixture directory is a supported version.
const supportedVersions = await readFixtureVersions(fixturesDirectory);

const repositoryDirectory = path.resolve(runtimeDirectory, '..', '..', '..');

/**
 * How each framework consumer is built and checked. By default a consumer tests
 * `@qrcodesdk/<framework>`, starts from `fixtures/templates/<framework>`, copies `sourceFiles` from
 * that package's `runtime` directory, and builds to `dist`.
 */
const frameworks = {
  angular: {
    name: 'Angular',
    sourceFiles: [['smoke-consumer.ts', 'src/app.ts']],
    outputDirectory: ['dist', 'angular-consumer', 'browser'],
    adapterOnly: true,
  },
  next: {
    name: 'Next.js',
    packageName: 'react',
    templateDirectory: path.join(repositoryDirectory, 'packages', 'react', 'runtime', 'next-app'),
    sourceFiles: [['qrcode-error.tsx', 'app/qrcode-error.tsx']],
    outputDirectory: ['out'],
    adapterOnly: true,
    // Every Next.js fixture runs on React 19.
    rendered: {name: 'React', version: '19'},
    checkInitialHTML: checkNextInitialHTML,
    checkMountedPage: checkNextMountedPage,
  },
  react: {
    name: 'React',
    sourceFiles: [
      ['smoke-consumer.tsx', 'src/main.tsx'],
      ['qrcode-error.tsx', 'src/qrcode-error.tsx'],
    ],
    adapterOnly: true,
  },
  solid: {
    name: 'Solid',
    sourceFiles: [['smoke-consumer.tsx', 'src/smoke-consumer.tsx']],
    // Solid's compiler discovers JSX packages from the consumer manifest.
    saveInstalledPackages: true,
    adapterOnly: true,
    checkInitialHTML: checkSolidInitialHTML,
    checkInteractions: checkSolidUpdates,
  },
  svelte: {
    name: 'Svelte',
    sourceFiles: [
      ['smoke-consumer.svelte', 'src/smoke-consumer.svelte'],
      ['smoke-main.ts', 'src/main.ts'],
    ],
    adapterOnly: true,
    checkMountedPage: checkSvelteMountedPage,
  },
  vue: {
    name: 'Vue',
    // The build runs `vue-tsc` on all of them. The application does not import the type checks.
    sourceFiles: [
      ['smoke-consumer.ts', 'src/main.ts'],
      ['component-types.tsx', 'src/component-types.tsx'],
      ['component-types.vue', 'src/component-types.vue'],
    ],
    adapterOnly: true,
  },
};

assert.ok(framework && supportedVersions.has(framework), `Unsupported framework: ${framework}`);
assert.ok(Object.hasOwn(frameworks, framework), `Missing consumer configuration for ${framework}`);
assert.ok(
  frameworkVersion && supportedVersions.get(framework).has(frameworkVersion),
  `Unsupported ${framework} version: ${frameworkVersion}`,
);
assert.ok(packageDirectory, 'QRCODESDK_PACKAGES must point to the packed package directory');

const consumer = frameworks[framework];
const frameworkName = consumer.name;
const packageName = consumer.packageName ?? framework;
globalThis.console.log(
  `Testing installed @qrcodesdk/${packageName} package with ${frameworkName} ${frameworkVersion}`,
);

const temporaryDirectory = await mkdtemp(
  path.join(tmpdir(), `qrcodesdk-${framework}-${frameworkVersion}-`),
);
const consumerDirectory = path.join(temporaryDirectory, `${framework}-consumer`);
let browser;
let server;

try {
  const selection = await selectSdkInstall(packageDirectory, ['core', 'browser', packageName], {
    candidates: process.env['QRCODESDK_CANDIDATES'],
    published: process.env['QRCODESDK_PUBLISHED'],
  });
  logSuccess('found exactly one packed tarball for each required QRCodeSDK package');

  const templateDirectory =
    consumer.templateDirectory ?? path.join(fixturesDirectory, 'templates', framework);
  await cp(templateDirectory, consumerDirectory, {recursive: true});
  await cp(path.join(fixturesDirectory, `${framework}-${frameworkVersion}`), consumerDirectory, {
    recursive: true,
  });

  for (const [source, target] of consumer.sourceFiles) {
    await copyFile(
      path.join(repositoryDirectory, 'packages', packageName, 'runtime', source),
      path.join(consumerDirectory, target),
    );
  }

  const npmEnvironment = {npm_config_yes: 'true'};
  await run('npm', ['ci', '--ignore-scripts', '--strict-peer-deps', '--no-audit', '--no-fund'], {
    cwd: consumerDirectory,
    env: npmEnvironment,
  });
  // Overrides bypass the declared ranges, so a selection of versions installs without them.
  if (consumer.adapterOnly && selection.isDefault) {
    await installAdapterOnly(selection.tarballs, npmEnvironment);
  } else {
    const save = consumer.saveInstalledPackages ? '--save-exact' : '--no-save';
    await installPackages([save, ...selection.specs], npmEnvironment);
  }
  await assertSdkInstall(consumerDirectory, selection);

  logSuccess(`created a ${frameworkName} consumer and installed the packed packages`);

  await run('npm', ['run', 'build'], {cwd: consumerDirectory, env: npmEnvironment});
  logSuccess('framework consumer builds successfully');

  const outputDirectory = path.join(consumerDirectory, ...(consumer.outputDirectory ?? ['dist']));
  const staticServer = await serve(outputDirectory);
  server = staticServer.server;
  browser = await chromium.launch({headless: true});

  const page = await browser.newPage();
  const browserErrors = [];
  let boundaryErrorLogged = false;

  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // React also logs the error that the boundary of the `component-error` section catches, once.
    if (
      packageName === 'react' &&
      !boundaryErrorLogged &&
      message.text().includes('QR code payload is too large')
    ) {
      boundaryErrorLogged = true;
      return;
    }
    browserErrors.push(message.text());
  });

  const initialResponse = await globalThis.fetch(staticServer.origin);
  const initialHTML = await initialResponse.text();
  await consumer.checkInitialHTML?.(initialHTML);

  await page.goto(staticServer.origin, {waitUntil: 'networkidle'});
  await page.locator('[data-testid="qrcode-svg"] svg').waitFor();
  await page.locator('[data-testid="qrcode-canvas"] canvas').waitFor();
  await page.locator('[data-testid="qrcode-image"] img').waitFor();
  await page.locator('[data-testid="qrcode-jpeg"] img').waitFor();
  await page.locator('[data-testid="qrcode-kanji-svg"] svg').waitFor();
  await consumer.checkMountedPage?.(page);
  logSuccess('built consumer loads in Chromium and mounts all QR renderers');

  for (const id of ['validation-error', 'component-error']) {
    await page
      .getByTestId(id)
      .filter({hasText: /^PAYLOAD_TOO_LARGE$/})
      .waitFor();
  }
  logSuccess('re-exported QRCodeError matches errors from qrcode() and from a component');

  const result = await page.evaluate(async () => {
    const check = (value, message) => {
      if (!value) throw new Error(message);
      return value;
    };
    const versionElement = check(
      globalThis.document.querySelector('[data-testid="framework-version"]'),
      'Expected the framework version marker',
    );
    const svg = check(
      globalThis.document.querySelector('[data-testid="qrcode-svg"] svg'),
      'Expected an SVG QR code',
    );
    const canvas = check(
      globalThis.document.querySelector('[data-testid="qrcode-canvas"] canvas'),
      'Expected a Canvas QR code',
    );
    const image = check(
      globalThis.document.querySelector('[data-testid="qrcode-image"] img'),
      'Expected an Image QR code',
    );

    const jpeg = check(
      globalThis.document.querySelector('[data-testid="qrcode-jpeg"] img'),
      'Expected a JPEG QR code',
    );
    const kanjiSvg = check(
      globalThis.document.querySelector('[data-testid="qrcode-kanji-svg"] svg'),
      'Expected a Kanji SVG QR code',
    );

    await image.decode();
    await jpeg.decode();

    const context = check(canvas.getContext('2d'), 'Expected a 2D canvas context');
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let hasDarkPixel = false;
    let hasLightPixel = false;

    for (let index = 0; index < pixels.length; index += 4) {
      const red = pixels[index];
      const green = pixels[index + 1];
      const blue = pixels[index + 2];
      const alpha = pixels[index + 3];

      hasDarkPixel ||= red === 0 && green === 0 && blue === 0 && alpha === 255;
      hasLightPixel ||= red === 255 && green === 255 && blue === 255 && alpha === 255;
      if (hasDarkPixel && hasLightPixel) break;
    }

    return {
      frameworkVersion: versionElement.textContent?.trim(),
      svgWidth: svg.getAttribute('width'),
      svgHeight: svg.getAttribute('height'),
      svgPaths: svg.querySelectorAll('path').length,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      hasDarkPixel,
      hasLightPixel,
      imageSource: image.src,
      imageWidth: image.naturalWidth,
      imageHeight: image.naturalHeight,
      imageAlt: image.alt,
      imageAriaLabel: image.getAttribute('aria-label'),
      jpegSource: jpeg.src,
      jpegWidth: jpeg.naturalWidth,
      jpegHeight: jpeg.naturalHeight,
      kanjiSvgWidth: kanjiSvg.getAttribute('width'),
      kanjiSvgPaths: kanjiSvg.querySelectorAll('path').length,
    };
  });

  const renderedFrameworkName = consumer.rendered?.name ?? frameworkName;
  const renderedFrameworkVersion = consumer.rendered?.version ?? frameworkVersion;
  const versionPattern = renderedFrameworkVersion.replaceAll('.', '\\.');
  assert.match(
    result.frameworkVersion ?? '',
    new RegExp(`^${renderedFrameworkName} ${versionPattern}(?:\\.|$)`),
    `Expected ${renderedFrameworkName} ${renderedFrameworkVersion}, received ${result.frameworkVersion}`,
  );
  logSuccess(`consumer runs with ${result.frameworkVersion}`);

  assert.equal(result.svgWidth, '46');
  assert.equal(result.svgHeight, '46');
  assert.ok(result.svgPaths > 0, 'Expected SVG QR paths');
  logSuccess('SVG component renders the expected 46×46 QR code');

  assert.equal(result.canvasWidth, 46);
  assert.equal(result.canvasHeight, 46);
  assert.ok(result.hasDarkPixel, 'Expected dark canvas pixels');
  assert.ok(result.hasLightPixel, 'Expected light canvas pixels');
  logSuccess('Canvas component renders the expected dimensions and pixel colors');

  assert.match(result.imageSource, /^data:image\/png;base64,/);
  assert.equal(result.imageWidth, 46);
  assert.equal(result.imageHeight, 46);
  assert.equal(result.imageAlt, 'Framework runtime QR code');
  assert.equal(result.imageAriaLabel, 'Framework runtime QR code');
  logSuccess('Image component renders a loaded PNG with accessible text');

  assert.match(result.jpegSource, /^data:image\/jpeg;base64,/);
  assert.equal(result.jpegWidth, 46);
  assert.equal(result.jpegHeight, 46);
  logSuccess('JPEG component renders a loaded 46×46 JPEG');

  // 東京タワー fits version 1 (46×46 here) only in Kanji mode; as UTF-8 octets it needs version 2.
  assert.equal(result.kanjiSvgWidth, '46', 'Expected a version 1 Kanji mode QR code');
  assert.ok(result.kanjiSvgPaths > 0, 'Expected Kanji SVG QR paths');
  logSuccess('re-exported Kanji table enables Kanji mode in the SVG component');

  await consumer.checkInteractions?.(page, result);

  assert.deepEqual(browserErrors, [], `Unexpected browser errors:\n${browserErrors.join('\n')}`);
  logSuccess('browser reports no page or console errors');

  globalThis.console.log(
    `@qrcodesdk/${packageName} installed-package smoke test passed with ${frameworkName} ${frameworkVersion} and ${result.frameworkVersion}`,
  );
} finally {
  await Promise.allSettled([browser?.close(), closeServer(server)]);
  await rm(temporaryDirectory, {recursive: true, force: true});
}

function installPackages(arguments_, env) {
  return run(
    'npm',
    ['install', '--ignore-scripts', '--strict-peer-deps', '--no-audit', '--no-fund', ...arguments_],
    {cwd: consumerDirectory, env},
  );
}

/**
 * Installs the adapter as the only QRCodeSDK dependency of the application. Overrides take its Core
 * and Browser dependencies from the local tarballs. Nesting them inside the adapter makes the build
 * fail if the application imports one of them.
 */
async function installAdapterOnly([core, browserPackage, adapter], env) {
  const manifestFile = path.join(consumerDirectory, 'package.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  manifest.overrides = {
    '@qrcodesdk/core': `file:${core}`,
    '@qrcodesdk/browser': `file:${browserPackage}`,
  };
  await writeFile(manifestFile, JSON.stringify(manifest, null, 2));
  await installPackages(['--save-exact', '--install-strategy=nested', adapter], env);

  const {dependencies} = JSON.parse(await readFile(manifestFile, 'utf8'));
  const adapterName = `@qrcodesdk/${packageName}`;
  assert.deepEqual(
    Object.keys(dependencies).filter((name) => name.startsWith('@qrcodesdk/')),
    [adapterName],
  );
  const lockfile = await readFile(
    path.join(consumerDirectory, 'node_modules', '.package-lock.json'),
    'utf8',
  );
  const installed = Object.entries(JSON.parse(lockfile).packages)
    .filter(([directory]) => /node_modules\/@qrcodesdk\/[^/]+$/u.test(directory))
    .map(([directory, {resolved}]) => [directory, path.basename(resolved)]);
  const adapterDirectory = `node_modules/${adapterName}`;
  assert.deepEqual(Object.fromEntries(installed), {
    [adapterDirectory]: path.basename(adapter),
    [`${adapterDirectory}/node_modules/@qrcodesdk/browser`]: path.basename(browserPackage),
    [`${adapterDirectory}/node_modules/@qrcodesdk/core`]: path.basename(core),
  });
  logSuccess(`${adapterName} is the only QRCodeSDK package that the application can import`);
}

async function checkNextInitialHTML(initialHTML) {
  assert.match(initialHTML, /data-testid="qrcode-svg"[^]*<svg/);
  // The page builds this payload and shape through the adapter's server-safe entries.
  const adapterRequire = createRequire(
    path.join(consumerDirectory, 'node_modules', '@qrcodesdk', 'react', 'package.json'),
  );
  const importCore = (entry) => import(pathToFileURL(adapterRequire.resolve(entry)).href);
  const {QRCodeSVGRenderer, qrcode} = await importCore('@qrcodesdk/core');
  const {rounded} = await importCore('@qrcodesdk/core/style');
  const serverSVG = qrcode('WIFI:T:WPA;S:Office;P:secret;;').render(
    QRCodeSVGRenderer({style: {moduleSize: 2, quietZone: 1, modules: rounded()}}),
  );
  assert.ok(
    initialHTML.includes(`data-testid="qrcode-server-svg"><div>${serverSVG}</div>`),
    'Expected the styled Wi-Fi QR code of the Server Component',
  );
  assert.match(initialHTML, /data-testid="qrcode-styled-svg"[^]*<svg/);
  assert.match(initialHTML, /<image href="data:image\/svg\+xml/);
  assert.doesNotMatch(initialHTML, /data-testid="qrcode-image"[^]*<img/);
  assert.doesNotMatch(initialHTML, /data-testid="qrcode-jpeg"[^]*<img/);
  assert.doesNotMatch(initialHTML, /data-testid="qrcode-canvas"[^]*<canvas/);
  logSuccess('Next.js initial HTML contains SVG markup and permanent image and canvas wrappers');
}

async function checkNextMountedPage(page) {
  await page.locator('[data-testid="qrcode-server-svg"] svg').waitFor();
  await page.locator('[data-testid="qrcode-styled-svg"] svg image').waitFor();
  assert.equal(
    await page.locator('[data-testid="qrcode-styled-svg"] path[fill="#ff0000"]').count(),
    1,
  );
  logSuccess(
    'Next.js supports direct server component imports and client-owned style and center-image factories',
  );
}

function checkSolidInitialHTML(initialHTML) {
  assert.match(initialHTML, /<div[^>]*data-testid="solid-svg-wrapper"[^>]*>\s*<svg/u);
  for (const id of ['solid-canvas-wrapper', 'solid-png-wrapper']) {
    assert.match(initialHTML, new RegExp(`<div[^>]*data-testid="${id}"[^>]*></div>`, 'u'));
  }
  logSuccess('Solid server-renders SVG and leaves permanent wrappers for Canvas and PNG');
}

async function checkSvelteMountedPage(page) {
  const section = page.locator('[data-testid="qrcode-reactive-svg"]');
  await section.locator('svg image').waitFor();
  await section.getByRole('button', {name: 'Update options'}).click();
  await section.locator('svg image').waitFor();
  logSuccess('Svelte preserves opaque center images in deep reactive options');
}

async function checkSolidUpdates(page, {imageSource: originalImageSource}) {
  for (const [testId, mime] of [
    ['qrcode-gif', 'gif'],
    ['qrcode-webp', 'webp'],
  ]) {
    const src = await page
      .getByTestId(testId)
      .locator('img')
      .evaluate(async (image) => {
        await image.decode();
        return image.src;
      });
    assert.ok(src.startsWith(`data:image/${mime};base64,`));
  }

  const svgWrapper = page.getByTestId('solid-svg-wrapper');
  const svg = svgWrapper.locator('svg');
  const originalPath = await svg.locator('path[fill-rule="evenodd"]').first().getAttribute('d');
  assert.equal(await svgWrapper.getAttribute('class'), 'initial');
  await page.getByRole('button', {name: 'Update QR codes'}).click();

  await svgWrapper.locator('svg[width="69"]').waitFor();
  await page.getByTestId('solid-canvas-wrapper').locator('canvas[width="69"]').waitFor();
  assert.equal(await svgWrapper.getAttribute('class'), 'updated');
  const canvas = page.getByTestId('solid-canvas-wrapper').locator('canvas');
  const renderedCanvas = await canvas.elementHandle();
  await page.getByRole('button', {name: 'Copy QR options'}).click();
  assert.ok(await canvas.evaluate((current, previous) => current === previous, renderedCanvas));
  await renderedCanvas.dispose();

  const updatedPath = await svg.locator('path[fill-rule="evenodd"]').first().getAttribute('d');
  assert.ok(updatedPath && updatedPath !== originalPath);
  const updatedImageSource = await page
    .getByTestId('solid-png-wrapper')
    .locator('img')
    .getAttribute('src');
  assert.ok(updatedImageSource?.startsWith('data:image/png;base64,'));
  assert.notEqual(updatedImageSource, originalImageSource);

  const [svgDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', {name: 'Download SVG'}).click(),
  ]);
  assert.equal(svgDownload.suggestedFilename(), 'solid.svg');
  assert.ok((await readFile(await svgDownload.path(), 'utf8')).includes(updatedPath));

  const [pngDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', {name: 'Download PNG'}).click(),
  ]);
  assert.equal(pngDownload.suggestedFilename(), 'solid.png');
  assert.deepEqual(
    await readFile(await pngDownload.path()),
    Buffer.from(updatedImageSource.split(',')[1], 'base64'),
  );
  logSuccess('Solid hydrates, updates the renderers, and downloads the updated SVG and PNG');
}

async function serve(directory) {
  const server = createServer(async (request, response) => {
    try {
      const requestUrl = new globalThis.URL(request.url ?? '/', 'http://localhost');
      const requestPath = decodeURIComponent(requestUrl.pathname);
      const relativePath = requestPath === '/' ? 'index.html' : requestPath.slice(1);
      const filePath = path.resolve(directory, relativePath);
      const relativeFilePath = path.relative(directory, filePath);

      if (relativeFilePath.startsWith('..') || path.isAbsolute(relativeFilePath)) {
        throw new Error('Requested path is outside the consumer build');
      }

      const file = await stat(filePath);
      if (!file.isFile()) throw new Error('Requested path is not a file');

      response.statusCode = 200;
      response.setHeader('content-type', contentType(filePath));
      createReadStream(filePath).pipe(response);
    } catch {
      response.statusCode = 404;
      response.end('Not found');
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === 'object');

  return {server, origin: `http://127.0.0.1:${address.port}`};
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    if (!server) {
      resolve();
      return;
    }

    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function contentType(filePath) {
  return (
    {
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.ico': 'image/x-icon',
      '.js': 'text/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
    }[path.extname(filePath)] ?? 'application/octet-stream'
  );
}
