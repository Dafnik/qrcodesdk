import assert from 'node:assert/strict';
import {afterEach, describe, test} from 'node:test';

import {type QRCodeDataImageURL, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

import {generatePlaygroundCode} from './playground-code-generator.ts';
import {
  type PlaygroundOptions,
  type PlaygroundPreparedImage,
  clearPlaygroundImage,
  defaultPlaygroundOptions,
  playgroundImageStatus,
  playgroundOptions,
  playgroundPreparedImage,
  preparePlaygroundImage,
  preparePlaygroundLogo,
  playgroundSize,
  resetQrOptions,
  setPlaygroundImagePadding,
  setPlaygroundImageSize,
  updatePlaygroundImage,
  updateQrOptions,
} from './playground-options.ts';
import {
  createPlaygroundCanvasOptions,
  createPlaygroundImageOptions,
  createPlaygroundSVGOptions,
  playgroundCenterImageLayout,
} from './playground-renderer-options.ts';
import {hasQRCodeError} from './qrcode-error-checker.ts';
import {readQrOptionsFromSearchParams, writeQrOptionsToSearchParams} from './query-sync.ts';

const preparedImage: PlaygroundPreparedImage = {
  dataUrl: 'data:image/png;base64,cHJlcGFyZWQ=' as QRCodeDataImageURL,
  element: {width: 4, height: 2} as HTMLImageElement,
  fileName: 'logo.png',
  size: 0.3,
  padding: 0.5,
  clearBackground: false,
};

test('checks raster preview dimensions before accessing the browser canvas', () => {
  const params = new URLSearchParams({'module-size': '200'});
  for (const output of ['canvas', 'png', 'webp', 'gif', 'jpeg']) {
    params.set('output', output);
    const options = readQrOptionsFromSearchParams(params);
    assert.match(String(hasQRCodeError(options)), /exceeds the browser preview limit/);
  }

  params.set('output', 'svg');
  assert.equal(hasQRCodeError(readQrOptionsFromSearchParams(params)), undefined);
});

test('empty size and quiet zone inputs render like the defaults of every symbol', () => {
  const svg = (options: PlaygroundOptions) => {
    const {matrix, ...rendererOptions} = createPlaygroundSVGOptions(options, undefined);
    return qrcode(options.payload).options(matrix).render(QRCodeSVGRenderer(rendererOptions));
  };

  for (const [symbol, quietZone] of [
    [{}, 4],
    [{micro: true}, 2],
    [{rmqr: true}, 2],
  ] as const) {
    const options: PlaygroundOptions = {...defaultPlaygroundOptions, ...symbol, payload: '12345'};
    const empty = {...options, moduleSize: undefined, quietZone: undefined};

    assert.deepEqual(playgroundSize(empty), {moduleSize: 8, quietZone});
    assert.equal(hasQRCodeError(empty, undefined), undefined);
    assert.equal(svg(empty), svg({...options, moduleSize: 8, quietZone}));
  }
});

test('an empty quiet zone follows a Micro QR code that falls back to a standard one', () => {
  const micro: PlaygroundOptions = {
    ...defaultPlaygroundOptions,
    payload: '12345',
    micro: true,
    microFallback: true,
    quietZone: undefined,
  };
  for (const [patch, quietZone] of [
    [{}, 2],
    // No Micro QR code has level H, and M2 has no level Q.
    [{errorCorrectionLevel: 'H'}, 4],
    [{microVersion: 'M2', errorCorrectionLevel: 'Q'}, 4],
    // The payload does not fit a Micro QR code.
    [{payload: 'https://qrcodesdk.dev'}, 4],
  ] as const) {
    const options: PlaygroundOptions = {...micro, ...patch};
    const {matrix, ...rendererOptions} = createPlaygroundSVGOptions(options, undefined);
    const builder = qrcode(options.payload).options(matrix);
    assert.equal(playgroundSize(options).quietZone, quietZone);
    assert.equal(
      builder.render(QRCodeSVGRenderer(rendererOptions)),
      builder.render(QRCodeSVGRenderer({style: {moduleSize: 8}})),
    );
    assert.match(
      generatePlaygroundCode(options).code,
      new RegExp(`moduleSize: 8,\\s+quietZone: ${quietZone},`),
    );

    const params = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      options,
      defaultPlaygroundOptions,
    );
    assert.equal(playgroundSize(readQrOptionsFromSearchParams(params)).quietZone, quietZone);
  }
});

test('reports out-of-range sizes and quiet zones instead of replacing them', () => {
  for (const [patch, message] of [
    [{moduleSize: 0}, /moduleSize must be a positive safe integer/],
    [{moduleSize: 2.5}, /moduleSize must be a positive safe integer/],
    [{quietZone: -3}, /quietZone must be a non-negative safe integer/],
    // The size check of the raster previews must not hide the reason.
    [{moduleSize: 5000.5}, /moduleSize must be a positive safe integer/],
  ] as const) {
    for (const output of ['svg', 'canvas', 'png', 'webp', 'gif', 'jpeg'] as const) {
      assert.match(
        String(hasQRCodeError({...defaultPlaygroundOptions, ...patch, output}, undefined)),
        message,
      );
    }
  }
});

describe('playground prepared image options', () => {
  afterEach(() => {
    clearPlaygroundImage();
  });

  test('creates center image factories from the embedded URL and the loaded element', () => {
    const svgOptions = createPlaygroundSVGOptions(defaultPlaygroundOptions, preparedImage);
    const imageOptions = createPlaygroundImageOptions(defaultPlaygroundOptions, preparedImage);
    const canvasOptions = createPlaygroundCanvasOptions(defaultPlaygroundOptions, preparedImage);

    assert.deepEqual(playgroundCenterImageLayout(preparedImage), {
      size: 0.3,
      padding: 0.5,
      clearBackground: false,
    });
    assert.ok(svgOptions.centerImage);
    assert.ok(imageOptions.centerImage);
    assert.ok(canvasOptions.centerImage);
    assert.equal(svgOptions.matrix?.eci, false);
    assert.equal(imageOptions.matrix?.eci, false);
    assert.equal(canvasOptions.matrix?.eci, false);

    const {matrix, ...rendererOptions} = svgOptions;
    const builder = qrcode(defaultPlaygroundOptions.payload).options(matrix);
    const width = builder.matrix().width * 0.3;
    const svg = builder.render(QRCodeSVGRenderer(rendererOptions));
    assert.match(svg, new RegExp(`<image href="${preparedImage.dataUrl}"[^>]* width="${width}"`));
  });

  test('reports an invalid center image layout as a QR code error', () => {
    const invalid = {...preparedImage, size: 2};

    assert.throws(() => createPlaygroundSVGOptions(defaultPlaygroundOptions, invalid));
    assert.match(String(hasQRCodeError(defaultPlaygroundOptions, invalid)), /centerImage\.size/);
  });

  test('forwards enabled ECI through every renderer and error-checking path', () => {
    const options = {...defaultPlaygroundOptions, eci: true};

    assert.equal(createPlaygroundSVGOptions(options, preparedImage).matrix?.eci, true);
    assert.equal(createPlaygroundImageOptions(options, preparedImage).matrix?.eci, true);
    assert.equal(createPlaygroundCanvasOptions(options, preparedImage).matrix?.eci, true);
    assert.equal(hasQRCodeError(options, undefined), undefined);
  });

  test('passes the JPEG quality only to JPEG output', () => {
    const options = {...defaultPlaygroundOptions, quality: 40};

    assert.equal(createPlaygroundImageOptions({...options, output: 'jpeg'}).quality, 40);
    assert.equal('quality' in createPlaygroundImageOptions({...options, output: 'png'}), false);
    assert.equal(
      'quality' in createPlaygroundImageOptions({...defaultPlaygroundOptions, output: 'jpeg'}),
      false,
    );
  });

  test('updates options without replacing prepared sources', () => {
    playgroundPreparedImage.set(preparedImage);

    updatePlaygroundImage({size: 0.6, padding: 2, clearBackground: true});

    assert.deepEqual(playgroundPreparedImage.get(), {
      ...preparedImage,
      size: 0.6,
      padding: 2,
      clearBackground: true,
    });
  });

  test('restores the default layout for empty image inputs and limits other values', () => {
    playgroundPreparedImage.set(preparedImage);

    setPlaygroundImageSize(null);
    setPlaygroundImagePadding(null);
    const empty = playgroundPreparedImage.get();
    assert.equal(empty?.size, undefined);
    assert.equal(empty?.padding, undefined);
    const svg = (image: PlaygroundPreparedImage | undefined) => {
      const {matrix, ...rendererOptions} = createPlaygroundSVGOptions(
        defaultPlaygroundOptions,
        image,
      );
      return qrcode('12345').options(matrix).render(QRCodeSVGRenderer(rendererOptions));
    };
    assert.equal(svg(empty), svg({...preparedImage, size: 0.3, padding: 1}));

    for (const [input, size] of [
      [0.5, 0.5],
      [0, 0.5],
      [7, 1],
      [-1, 0.01],
    ] as const) {
      setPlaygroundImageSize(input);
      assert.equal(playgroundPreparedImage.get()?.size, size, String(input));
    }
    for (const [input, padding] of [
      [0, 0],
      [2.5, 2.5],
      [-3, 0],
    ] as const) {
      setPlaygroundImagePadding(input);
      assert.equal(playgroundPreparedImage.get()?.padding, padding, String(input));
    }
  });

  test('reset removes session-only image and status state', () => {
    playgroundPreparedImage.set(preparedImage);
    playgroundImageStatus.set({state: 'ready'});
    updateQrOptions({eci: true});

    resetQrOptions();

    assert.equal(playgroundPreparedImage.get(), undefined);
    assert.deepEqual(playgroundImageStatus.get(), {state: 'idle'});
    assert.equal(playgroundOptions.get().eci, false);
  });

  test('reports image preparation failures and removes a previous image', async () => {
    playgroundPreparedImage.set(preparedImage);

    await preparePlaygroundImage(new File(['not an image'], 'notes.txt', {type: 'text/plain'}));

    assert.equal(playgroundPreparedImage.get(), undefined);
    assert.deepEqual(playgroundImageStatus.get(), {
      state: 'error',
      message: 'Choose an image file.',
    });
  });

  test('reports a stable error when the bundled logo cannot be loaded', async () => {
    playgroundPreparedImage.set(preparedImage);

    await preparePlaygroundLogo(async () => new Response(null, {status: 404}));

    assert.equal(playgroundPreparedImage.get(), undefined);
    assert.deepEqual(playgroundImageStatus.get(), {
      state: 'error',
      message: 'The QRCodeSDK logo could not be loaded.',
    });
  });
});
