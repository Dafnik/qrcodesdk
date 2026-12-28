import assert from 'node:assert/strict';
import {afterEach, describe, test} from 'node:test';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

import {generatePlaygroundCode} from './playground-code-generator.ts';
import {loadPlaygroundKanji} from './playground-kanji.ts';
import {
  generatedPlaygroundSymbol,
  isUnreliableMicroFinderRing,
  playgroundErrorCorrectionLevels,
  playgroundSymbolPatch,
} from './playground-matrix.ts';
import {
  type PlaygroundOptions,
  defaultPlaygroundOptions,
  playgroundOptions,
  playgroundPreparedImage,
  preparePlaygroundImage,
  resetQrOptions,
  setQrOptions,
  updateQrOptions,
} from './playground-options.ts';
import {applyQrPreset} from './playground-presets.ts';
import {createPlaygroundSVGOptions} from './playground-renderer-options.ts';
import {hasQRCodeError} from './qrcode-error-checker.ts';
import {readQrOptionsFromSearchParams, writeQrOptionsToSearchParams} from './query-sync.ts';

const microOptions: PlaygroundOptions = {
  ...defaultPlaygroundOptions,
  payload: '12345',
  micro: true,
  quietZone: 2,
};

function renderMatrixSize(options: PlaygroundOptions): number {
  const {matrix} = createPlaygroundSVGOptions(options, undefined);
  return qrcode(options.payload).options(matrix).matrix().width;
}

describe('playground Micro QR options', () => {
  test('generates a Micro QR code and ignores the standard-only options', () => {
    const options: PlaygroundOptions = {
      ...microOptions,
      version: 10,
      mask: 3,
      eci: true,
      optimizeSegments: true,
    };

    assert.equal(renderMatrixSize(options), 13);
    assert.equal(renderMatrixSize({...options, microVersion: 'M4'}), 17);
    assert.equal(renderMatrixSize({...options, micro: false}), 57);
    assert.equal(hasQRCodeError(options, undefined), undefined);
  });

  test('applies the Micro QR version, mask, and fallback', () => {
    const svg = (options: PlaygroundOptions) => {
      const {matrix, ...rendererOptions} = createPlaygroundSVGOptions(options, undefined);
      return qrcode(options.payload).options(matrix).render(QRCodeSVGRenderer(rendererOptions));
    };

    assert.notEqual(svg({...microOptions, microMask: 0}), svg({...microOptions, microMask: 1}));

    const url = {...microOptions, payload: 'https://qrcodesdk.dev'};
    assert.ok(hasQRCodeError(url, undefined));
    assert.equal(hasQRCodeError({...url, microFallback: true}, undefined), undefined);
    assert.equal(renderMatrixSize({...url, microFallback: true}), 25);
  });

  test('passes the Kanji table, so Japanese text fits a smaller Micro QR code', async () => {
    await loadPlaygroundKanji();
    const options: PlaygroundOptions = {
      ...microOptions,
      payload: '東京タワー',
      errorCorrectionLevel: 'L',
    };

    // Five Kanji characters fit M3, while their 15 UTF-8 bytes need M4.
    assert.equal(renderMatrixSize({...options, kanji: true}), 15);
    assert.equal(renderMatrixSize({...options, mode: 'kanji'}), 15);
    assert.equal(renderMatrixSize(options), 17);
  });

  test('moves a default quiet zone to the default of the selected symbol', () => {
    const standard = {micro: false, rmqr: false};
    assert.deepEqual(playgroundSymbolPatch({quietZone: 4}, 'micro'), {
      micro: true,
      rmqr: false,
      quietZone: 2,
    });
    assert.deepEqual(playgroundSymbolPatch({quietZone: 2, micro: true}, 'standard'), {
      ...standard,
      quietZone: 4,
    });
    assert.deepEqual(playgroundSymbolPatch({quietZone: 6}, 'micro'), {micro: true, rmqr: false});
    assert.deepEqual(playgroundSymbolPatch({quietZone: undefined}, 'standard'), standard);
  });

  test('flags the finder rings that ZXing cannot locate in Micro QR codes', () => {
    for (const shape of ['rounded', 'extra-rounded', 'diagonal-rounded', 'circle'] as const) {
      assert.equal(isUnreliableMicroFinderRing(shape), true, shape);
    }
    for (const shape of [undefined, 'square', 'diagonal'] as const) {
      assert.equal(isUnreliableMicroFinderRing(shape), false, shape);
    }
  });
});

describe('playground Micro QR error correction', () => {
  afterEach(() => {
    resetQrOptions();
  });

  /** The level in the store, after checking that the select offers it and that it generates a code. */
  function storedLevel() {
    const options = playgroundOptions.get();
    const level = options.errorCorrectionLevel ?? 'M';
    assert.ok(playgroundErrorCorrectionLevels(options).includes(level));
    assert.equal(hasQRCodeError(options, undefined), undefined);
    return level;
  }

  function selectSymbol(symbol: 'standard' | 'micro' | 'rmqr') {
    updateQrOptions(playgroundSymbolPatch(playgroundOptions.get(), symbol));
  }

  test('offers only levels that core generates for the version and the fallback', () => {
    for (const microVersion of [undefined, 'M1', 'M2', 'M3', 'M4'] as const) {
      for (const microFallback of [false, true]) {
        const options = {...microOptions, microVersion, microFallback};
        const generated = (['L', 'M', 'Q', 'H'] as const).filter(
          (errorCorrectionLevel) => !hasQRCodeError({...options, errorCorrectionLevel}, undefined),
        );
        assert.deepEqual(playgroundErrorCorrectionLevels(options), generated);
      }
    }
  });

  test('switching to Micro QR lowers H to the highest level', () => {
    setQrOptions({...defaultPlaygroundOptions, payload: '12345', errorCorrectionLevel: 'H'});
    selectSymbol('micro');
    assert.equal(storedLevel(), 'Q');
    selectSymbol('rmqr');
    assert.equal(storedLevel(), 'H');
  });

  test('pinning a version keeps a level that the version supports', () => {
    for (const [microVersion, level] of [
      ['M1', 'M'],
      ['M2', 'M'],
      ['M3', 'M'],
      ['M4', 'Q'],
    ] as const) {
      setQrOptions({...microOptions, errorCorrectionLevel: 'Q'});
      updateQrOptions({microVersion});
      assert.equal(storedLevel(), level, microVersion);

      setQrOptions({...microOptions, errorCorrectionLevel: 'L'});
      updateQrOptions({microVersion});
      assert.equal(storedLevel(), 'L', microVersion);
    }
  });

  test('the fallback allows H until it is turned off', () => {
    setQrOptions({...microOptions, microFallback: true});
    updateQrOptions({errorCorrectionLevel: 'H'});
    assert.equal(storedLevel(), 'H');
    updateQrOptions({microFallback: false});
    assert.equal(storedLevel(), 'Q');
  });

  test('restored options and presets end in a supported level', () => {
    for (const [query, level] of [
      ['micro=true&level=H', 'Q'],
      ['micro=true&micro-version=M2&level=H', 'M'],
      ['micro=true&micro-version=M3&level=Q', 'M'],
      ['micro=true&micro-version=M2&micro-fallback=true&level=H', 'H'],
      ['rmqr=true&level=L', 'M'],
    ] as const) {
      setQrOptions(readQrOptionsFromSearchParams(new URLSearchParams(`payload=12345&${query}`)));
      assert.equal(storedLevel(), level, query);
      applyQrPreset('dots');
      assert.equal(storedLevel(), level, query);
    }
  });

  test('preparing a center image selects the highest level of the symbol', async (context) => {
    class FakeFileReader extends EventTarget {
      result = 'data:image/png;base64,cHJlcGFyZWQ=';
      readAsDataURL() {
        this.dispatchEvent(new Event('load'));
      }
    }
    class FakeImage {
      naturalWidth = 4;
      naturalHeight = 4;
      async decode() {}
    }
    const globals = {FileReader: FakeFileReader, Image: FakeImage};
    Object.assign(globalThis, globals);
    context.after(() => {
      for (const name of Object.keys(globals)) Reflect.deleteProperty(globalThis, name);
    });

    for (const [options, level] of [
      [{micro: false}, 'H'],
      [{micro: true}, 'Q'],
      [{micro: true, microVersion: 'M2'}, 'M'],
      [{micro: true, microFallback: true}, 'H'],
      [{rmqr: true}, 'H'],
    ] as const) {
      setQrOptions({...defaultPlaygroundOptions, payload: '12345', ...options});
      await preparePlaygroundImage(new File(['image'], 'logo.png', {type: 'image/png'}));
      assert.ok(playgroundPreparedImage.get());
      assert.equal(storedLevel(), level, JSON.stringify(options));
    }
  });

  test('detects when the fallback generates a standard QR code', () => {
    assert.equal(generatedPlaygroundSymbol(defaultPlaygroundOptions), 'standard');
    assert.equal(generatedPlaygroundSymbol({...microOptions, rmqr: true}), 'rmqr');
    assert.equal(generatedPlaygroundSymbol(microOptions), 'micro');

    const fallback: PlaygroundOptions = {...microOptions, microFallback: true};
    for (const [patch, symbol, width] of [
      [{}, 'micro', 13],
      [{errorCorrectionLevel: 'H'}, 'standard', 21],
      [{microVersion: 'M2', errorCorrectionLevel: 'Q'}, 'standard', 21],
      [{payload: 'https://qrcodesdk.dev'}, 'standard', 25],
    ] as const) {
      const options = {...fallback, ...patch};
      assert.equal(generatedPlaygroundSymbol(options), symbol);
      assert.equal(renderMatrixSize(options), width);
    }
  });
});

describe('playground Micro QR query synchronization', () => {
  test('round-trips the Micro QR options and omits their defaults', () => {
    const options: PlaygroundOptions = {
      ...microOptions,
      microVersion: 'M3',
      microMask: 2,
      microFallback: true,
    };
    const params = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      options,
      defaultPlaygroundOptions,
    );

    assert.equal(params.get('micro'), 'true');
    assert.equal(params.get('micro-version'), 'M3');
    assert.equal(params.get('micro-mask'), '2');
    assert.equal(params.get('micro-fallback'), 'true');

    const read = readQrOptionsFromSearchParams(params);
    assert.equal(read.micro, true);
    assert.equal(read.microVersion, 'M3');
    assert.equal(read.microMask, 2);
    assert.equal(read.microFallback, true);

    const defaults = writeQrOptionsToSearchParams(
      new URLSearchParams(),
      defaultPlaygroundOptions,
      defaultPlaygroundOptions,
    );
    for (const key of ['micro', 'micro-version', 'micro-mask', 'micro-fallback']) {
      assert.equal(defaults.has(key), false, key);
    }
  });

  test('ignores invalid Micro QR values', () => {
    const read = readQrOptionsFromSearchParams(
      new URLSearchParams('micro=yes&micro-version=M5&micro-mask=4&micro-fallback=1'),
    );

    assert.equal(read.micro, false);
    assert.equal(read.microVersion, undefined);
    assert.equal(read.microMask, undefined);
    assert.equal(read.microFallback, false);
  });
});

describe('playground Micro QR code generation', () => {
  test('imports microQR and passes it as the symbol without standard-only options', () => {
    const options: PlaygroundOptions = {
      ...microOptions,
      version: 10,
      mask: 3,
      eci: true,
      optimizeSegments: true,
      errorCorrectionLevel: 'L',
    };

    for (const packageName of ['react', 'vue', 'solid', 'svelte', 'angular'] as const) {
      const {code} = generatePlaygroundCode({...options, packageName});
      assert.match(
        code,
        new RegExp(`import \\{[^}]*\\bmicroQR\\b[^}]*\\} from '@qrcodesdk/${packageName}';`),
      );
      assert.match(code, /symbol: microQR\(\),/);
      assert.match(code, /errorCorrectionLevel: 'L',/);
      assert.doesNotMatch(code, /automaticSegmenter|version: 10|mask: 3|eci: true/);
    }
  });

  test('passes the Kanji table to microQR matrix options', () => {
    for (const packageName of ['react', 'vue', 'solid', 'svelte', 'angular'] as const) {
      const {code} = generatePlaygroundCode({...microOptions, kanji: true, packageName});
      assert.match(
        code,
        new RegExp(`import \\{[^}]*\\bkanji\\b[^}]*\\} from '@qrcodesdk/${packageName}';`),
      );
      assert.match(code, /symbol: microQR\(\),\n\s+kanji,/);
    }
  });

  test('writes the Micro QR version, mask, and fallback', () => {
    const {code} = generatePlaygroundCode({
      ...microOptions,
      packageName: 'react',
      microVersion: 'M2',
      microMask: 1,
      microFallback: true,
    });

    assert.match(
      code,
      / {6}symbol: microQR\(\{\n {8}version: 'M2',\n {8}mask: 1,\n {8}fallback: true,\n {6}\}\),/,
    );
  });
});
