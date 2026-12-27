import {describe, expect, test, vi} from 'vite-plus/test';

import {
  type QRCodeEncodingMode,
  type QRCodeErrorCorrectionLevel,
  type QRCodeMatrixOptions,
  type QRCodeVersion,
  qrcode,
} from '../../src';
import {kanji} from '../../src/kanji';
import {ECC_LEVELS_MAP} from '../../src/matrix/error-correction';
import {getNumberOfAvailableBitsForData} from '../../src/matrix/get-number-of-available-bits-for-data';
import {resolveKanjiLookup} from '../../src/matrix/kanji';
import {MODES_MAP} from '../../src/matrix/mode';
import {segmentsFitVersion} from '../../src/matrix/resolve-matrix-options';
import {createSingleSegment} from '../../src/matrix/segments';
import {automaticSegmenter} from '../../src/segmenter';
import {INVALID_MODES, fixturePayload, toRows} from '../helpers';
import {expectSquareMatrix} from './helpers';

const MODES = [
  'numeric',
  'alphanumeric',
  'octet',
  'kanji',
] as const satisfies readonly QRCodeEncodingMode[];

const ERROR_CORRECTION_LEVELS = [
  'L',
  'M',
  'Q',
  'H',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

const CAPACITY_CASES = Array.from({length: 40}, (_, index) => (index + 1) as QRCodeVersion).flatMap(
  (version) =>
    ERROR_CORRECTION_LEVELS.flatMap((errorCorrectionLevel) =>
      MODES.map((mode) => ({
        version,
        errorCorrectionLevel,
        mode,
        capacity: getSingleSegmentCapacity(version, mode, errorCorrectionLevel),
      })),
    ),
);

describe('qrcode().matrix()', () => {
  test('generates square matrices with expected sizes', () => {
    expectSquareMatrix(qrcode('123456789').version(1).mask(1).matrix(), 21);
    expectSquareMatrix(qrcode('123456789').version(40).mask(1).matrix(), 177);
  });

  test('keeps modules binary and shares role grids between matrices of one version', () => {
    const matrix = qrcode('roles').version(2).mask(0).matrix();
    const other = qrcode('other roles').version(2).mask(3).matrix();
    const rows = toRows(matrix);
    const finder = [
      [1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1],
    ];

    expect(rows.slice(0, 7).map((row) => row.slice(0, 7))).toEqual(finder);
    expect(rows[18]!.slice(16, 21)).toEqual([1, 0, 1, 0, 1]);
    expect(other.roles).toBe(matrix.roles);
    expect(matrix.roles[18 * 25 + 18]).toBe(5);
    expect(matrix.roles[2 * 25 + 2]).toBe(2);
  });

  test('prevents module and shared role mutations from changing later output', () => {
    const builder = qrcode('immutable matrix').version(2).mask(0);
    const matrix = builder.matrix();
    const expected = qrcode('immutable matrix').version(2).mask(0).matrix();

    expect(Object.isFrozen(matrix.modules)).toBe(true);
    expect(Object.isFrozen(matrix.roles)).toBe(true);
    for (const values of [matrix.modules, matrix.roles]) {
      expect(() => (values as number[]).fill(0)).toThrow(TypeError);
      expect(() => {
        (values as number[])[0] = 0;
      }).toThrow(TypeError);
      const copy = values.slice();
      copy.fill(0);
      expect(values).not.toEqual(copy);
    }
    expect(builder.matrix()).toEqual(expected);
    expect(qrcode('immutable matrix').version(2).mask(0).matrix()).toEqual(expected);
  });

  test('auto-detects modes and versions', () => {
    expect(qrcode('123456789').mask(1).matrix()).toEqual(
      qrcode('123456789').mode('numeric').mask(1).matrix(),
    );
    expect(qrcode('HELLO WORLD').mask(1).matrix()).toEqual(
      qrcode('HELLO WORLD').mode('alphanumeric').mask(1).matrix(),
    );
    expect(qrcode('hello world').mask(1).matrix()).toEqual(
      qrcode('hello world').mode('octet').mask(1).matrix(),
    );
    expect(qrcode(fixturePayload('numeric', 42)).mask(1).matrix().width).toBe(25);
  });

  test('uses mixed modes when opted in while explicit modes remain forced', () => {
    const payload = 'ABCD12345678901234567890abcd';
    const automatic = qrcode(payload).segmenter(automaticSegmenter).mask(1).matrix();
    const forcedOctet = qrcode(payload)
      .segmenter(automaticSegmenter)
      .mode('octet')
      .mask(1)
      .matrix();

    expect(automatic.width).toBe(25);
    expect(forcedOctet.width).toBe(29);
    expect(qrcode(payload).segmenter(automaticSegmenter).version(2).mask(1).matrix()).toEqual(
      automatic,
    );
    expect(
      qrcode(payload).segmenter(automaticSegmenter).mode('octet').mode(undefined).mask(1).matrix(),
    ).toEqual(automatic);
    expect(
      qrcode(payload)
        .segmenter(automaticSegmenter)
        .options({mode: 'octet'})
        .options({mode: undefined})
        .mask(1)
        .matrix(),
    ).toEqual(automatic);
    expect(
      qrcode('ABCDE12345678?A1A').segmenter(automaticSegmenter).version(1).matrix().width,
    ).toBe(21);
    expect(qrcode('ABCDE12345678?A1A').segmenter(automaticSegmenter).eci(true).matrix().width).toBe(
      25,
    );
    expect(() =>
      qrcode('ABCDE12345678?A1A').segmenter(automaticSegmenter).eci(true).version(1).matrix(),
    ).toThrow('QR code payload is too large');
  });

  test('keeps ECI opt-in, immutable, and resettable', () => {
    const payload = 'Grüße';
    const optionsMatrix = qrcode(payload).options({eci: true}).mask(0).matrix();
    const methodMatrix = qrcode(payload).eci(true).mask(0).matrix();
    const defaultMatrix = qrcode(payload).mask(0).matrix();

    expect(methodMatrix).toEqual(optionsMatrix);
    expect(methodMatrix).not.toEqual(defaultMatrix);
    expect(qrcode(payload).eci(false).mask(0).matrix()).toEqual(defaultMatrix);
    expect(qrcode(payload).eci(true).eci(undefined).mask(0).matrix()).toEqual(defaultMatrix);
    expect(qrcode(payload).options({eci: undefined}).mask(0).matrix()).toEqual(defaultMatrix);
  });

  test('does not change numeric or alphanumeric symbols when ECI is enabled', () => {
    for (const payload of ['1234567890', 'HELLO WORLD']) {
      expect(qrcode(payload).eci(true).mask(0).matrix()).toEqual(qrcode(payload).mask(0).matrix());
    }
  });

  test('builder matrix and renderer paths use matrix generation', () => {
    const matrix = qrcode('123456789').mode('numeric').mask(1).matrix();

    expect(matrix).toEqual(
      qrcode('123456789').mode('numeric').errorCorrection('M').mask(1).matrix(),
    );
    expect(
      qrcode('123456789')
        .mode('numeric')
        .mask(1)
        .render((value) => value.width),
    ).toBe(21);
  });

  test('caches one matrix for matrix and render calls', () => {
    const renderedMatrices: unknown[] = [];
    const builder = qrcode('cached matrix').renderer((matrix) => {
      renderedMatrices.push(matrix);
      return matrix;
    });

    const matrix = builder.matrix();

    expect(builder.matrix()).toBe(matrix);
    expect(builder.render()).toBe(matrix);
    expect(builder.render()).toBe(matrix);
    expect(Object.isFrozen(matrix)).toBe(true);
    expect(() => {
      (matrix as {width: number}).width = 0;
    }).toThrow(TypeError);
    expect(renderedMatrices).toEqual([matrix, matrix]);
    expect(builder.payload('new payload').matrix()).not.toBe(matrix);
    expect(builder.errorCorrection('H').matrix()).not.toBe(matrix);
  });

  test('builder options are immutable and retain the selected renderer', () => {
    const original = qrcode('123').renderer((matrix) => matrix.width);
    const configuredBuilders = [
      original.mode('numeric'),
      original.options({mode: 'numeric'}),
      original.errorCorrection('H'),
      original.version(2),
      original.mask(0),
      original.eci(true),
    ];

    for (const builder of configuredBuilders) {
      expect(builder).not.toBe(original);
      expect(builder.render()).toBeGreaterThanOrEqual(21);
    }
    expect(original.render()).toBe(21);
  });

  test.each(CAPACITY_CASES)(
    'enforces exact capacity for version $version, ECC $errorCorrectionLevel, mode $mode',
    ({version, errorCorrectionLevel, mode, capacity}) => {
      const oversizedData = fixturePayload(mode, capacity + 1, version);
      const exactData = oversizedData.slice(0, capacity);

      expectSquareMatrix(
        qrcode(exactData)
          .mode(mode)
          .kanji(kanji)
          .version(version)
          .errorCorrection(errorCorrectionLevel)
          .mask(0)
          .matrix(),
        17 + 4 * version,
      );
      expect(() =>
        qrcode(oversizedData)
          .mode(mode)
          .kanji(kanji)
          .version(version)
          .errorCorrection(errorCorrectionLevel)
          .mask(0)
          .matrix(),
      ).toThrow('QR code payload is too large');
    },
  );

  test('rejects incompatible payload formats and invalid numeric values', () => {
    expect(() => qrcode('ABC').mode('numeric').matrix()).toThrow('QR code payload is invalid');
    expect(() => qrcode('abc').mode('alphanumeric').matrix()).toThrow('QR code payload is invalid');
    expect(() => qrcode(fixturePayload('numeric', 7_090)).mode('numeric').matrix()).toThrow(
      'QR code payload is too large',
    );
    for (const invalidNumber of [
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      expect(() => qrcode(invalidNumber).matrix()).toThrow('QR code payload is invalid');
    }
  });

  test('accepts non-negative safe integer payload', () => {
    expect(qrcode(0).matrix().width).toBe(21);
    expect(qrcode(12345).matrix().width).toBe(21);
    expect(qrcode(Number.MAX_SAFE_INTEGER).matrix().width).toBe(21);
  });

  test.each([
    ['errorCorrectionLevel', {errorCorrectionLevel: 'X'}],
    ['errorCorrectionLevel', {errorCorrectionLevel: 'm'}],
    ['version', {version: 0}],
    ['version', {version: 41}],
    ['version', {version: 1.5}],
    ['version', {version: '1'}],
    ['mask', {mask: -1}],
    ['mask', {mask: 8}],
    ['mask', {mask: 0.5}],
    ['eci', {eci: 'false'}],
    ['eci', {eci: 'true'}],
    ['eci', {eci: 1}],
    ['eci', {eci: 0}],
    ['eci', {eci: ''}],
    ['eci', {eci: null}],
    ['symbol', {symbol: 'micro'}],
    ['symbol', {symbol: {}}],
    ['symbol', {symbol: null}],
  ])('rejects an invalid %s option: %j', (field, options) => {
    expect(() =>
      qrcode('HELLO')
        .options(options as unknown as QRCodeMatrixOptions)
        .matrix(),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
        details: {field, value: (options as Record<string, unknown>)[field]},
      }),
    );
  });

  test.each(INVALID_MODES)('rejects the unknown mode %j', (mode) => {
    const segmenter = vi.fn(automaticSegmenter);
    // The payloads that alphanumeric mode accepts used to throw `PAYLOAD_TOO_LARGE`.
    for (const payload of ['HELLO', 'hello', '漢字', '', 123]) {
      for (const options of [{}, {segmenter}, {kanji}, {version: 1}]) {
        expect(() =>
          qrcode(payload)
            .options({...options, mode} as unknown as QRCodeMatrixOptions)
            .matrix(),
        ).toThrowError(
          expect.objectContaining({
            code: 'INVALID_OPTIONS',
            details: {field: 'mode', value: mode},
          }),
        );
      }
    }
    expect(segmenter).not.toHaveBeenCalled();
  });

  test('treats undefined mode and eci options as unset', () => {
    expect(qrcode('hello').options({mode: undefined, eci: undefined}).matrix()).toEqual(
      qrcode('hello').matrix(),
    );
  });

  test('accepts every valid version, mask, and error-correction level', () => {
    expect(qrcode('HELLO').version(40).mask(7).errorCorrection('H').matrix().width).toBe(177);
    expect(qrcode('HELLO').version(1).mask(0).errorCorrection('L').matrix().width).toBe(21);
  });

  test('reports oversized payloads with the requested version', () => {
    expect(() => qrcode(fixturePayload('numeric', 42)).version(1).matrix()).toThrowError(
      expect.objectContaining({code: 'PAYLOAD_TOO_LARGE', details: {version: 1}}),
    );
  });

  test('throws Error instances for invalid runtime usage', () => {
    expect(() => qrcode('ABC').mode('numeric').matrix()).toThrow(Error);
  });
});

function getSingleSegmentCapacity(
  version: QRCodeVersion,
  mode: (typeof MODES)[number],
  errorCorrectionLevel: QRCodeErrorCorrectionLevel,
): number {
  const modeIndicator = MODES_MAP[mode];
  const eccLevel = ECC_LEVELS_MAP[errorCorrectionLevel];
  let minimum = 0;
  let maximum = getNumberOfAvailableBitsForData(version, eccLevel);

  while (minimum < maximum) {
    const candidate = Math.ceil((minimum + maximum) / 2);
    const segment = createSingleSegment(
      modeIndicator,
      fixturePayload(mode, candidate),
      resolveKanjiLookup(kanji),
    )!;
    if (segmentsFitVersion([segment], version, eccLevel, false)) minimum = candidate;
    else maximum = candidate - 1;
  }

  return minimum;
}
