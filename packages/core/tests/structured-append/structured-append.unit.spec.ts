import {readFileSync} from 'node:fs';
import {describe, expect, expectTypeOf, test, vi} from 'vite-plus/test';

import {
  QRCodeError,
  type QRCodeErrorCorrectionLevel,
  type QRCodeMatrixOptions,
  type QRCodeSymbolMatrixOptions,
  type QRCodeVersion,
  qrcode,
} from '../../src';
import {kanji} from '../../src/kanji';
import {encode} from '../../src/matrix/encode';
import {MODE_KANJI, MODE_NUMERIC, MODE_OCTET} from '../../src/matrix/mode';
import {MAX_PAYLOAD_LENGTH} from '../../src/matrix/payload';
import type {QRCodeEncodedSegment} from '../../src/matrix/types';
import {microQR} from '../../src/micro';
import {automaticSegmenter} from '../../src/segmenter';
import {
  type QRCodeStructuredAppendOptions,
  type QRCodeStructuredAppendPart,
  structuredAppend,
} from '../../src/structured-append';
import {getParity} from '../../src/structured-append/divide';
import {INVALID_MODES, fixturePayload, kanjiModeValues, toRows} from '../helpers';
import {bitsToBytes} from '../matrix/helpers';

const payloads = (parts: readonly QRCodeStructuredAppendPart[]) =>
  parts.map((part) => part.payload);
const matrixOf = (part: QRCodeStructuredAppendPart) =>
  qrcode(part.payload).options(part.matrix).matrix();
const widthOf = (version: number) => 17 + 4 * version;

function errorOf(run: () => unknown): QRCodeError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(QRCodeError);
    return error as QRCodeError;
  }
  throw new Error('Expected a QRCodeError');
}

type SegnoCase = QRCodeStructuredAppendOptions & {payload: string; codes: string[]};

function readSegnoCases(): {options: SegnoCase; codes: number[][][]}[] {
  const text = readFileSync(
    new URL('./__fixtures__/segno-structured-append.txt', import.meta.url),
    'utf8',
  );
  const cases: {options: SegnoCase; codes: number[][][]}[] = [];
  for (const block of text.trimEnd().split('\n\n').slice(1)) {
    if (block.startsWith('{')) cases.push({options: JSON.parse(block) as SegnoCase, codes: []});
    else {
      cases[cases.length - 1]!.codes.push(
        block.split('\n').map((row) => [...BigInt(`0x${row}`).toString(2)].slice(1).map(Number)),
      );
    }
  }
  return cases;
}

describe('structuredAppend() reference sequences', () => {
  test.each(readSegnoCases())(
    'matches segno for $options.codes.length $options.mode codes of $options.codes.0',
    ({options: {payload, codes: designators, ...options}, codes}) => {
      const parts = structuredAppend(payload, {...options, kanji});
      expect(parts).toHaveLength(designators.length);
      expect(parts.map((part) => toRows(matrixOf(part)))).toEqual(codes);
    },
  );

  test('splits the example of ISO/IEC 18004:2015 section 8.3', () => {
    const parts = structuredAppend('0123456789日本', {
      symbols: 3,
      kanji,
      segmenter: automaticSegmenter,
    });
    expect(payloads(parts)).toEqual(['0123', '4567', '89日本']);
  });
});

describe('getParity()', () => {
  test('matches the example of ISO/IEC 18004:2015 section 8.3', () => {
    expect(
      getParity([
        {mode: MODE_NUMERIC, payload: '0123456789'},
        {mode: MODE_KANJI, payload: kanjiModeValues('日本')},
      ]),
    ).toBe(0x85);
  });

  test('uses both Shift JIS bytes of the first and the last Kanji blocks', () => {
    // 点 is 935F and 茗 is E4AA in Shift JIS (ISO/IEC 18004:2015 section 7.4.6).
    expect(getParity([{mode: MODE_KANJI, payload: kanjiModeValues('点')}])).toBe(0x93 ^ 0x5f);
    expect(getParity([{mode: MODE_KANJI, payload: kanjiModeValues('茗')}])).toBe(0xe4 ^ 0xaa);
  });

  test('uses the UTF-8 bytes of octet segments', () => {
    expect(getParity([{mode: MODE_OCTET, payload: [0xf0, 0x9f, 0x98, 0x80]}])).toBe(0x77);
  });
});

describe('structured append header', () => {
  test('precedes the segments and is immediately followed by the ECI', () => {
    const segments = [
      {mode: MODE_NUMERIC, payload: '1'},
      {mode: MODE_OCTET, payload: [0x41]},
    ] satisfies QRCodeEncodedSegment[];
    const header = 0b0011_0010_0110_10000101;
    const numeric = '0001' + '0000000001' + '0001';
    const octet = '0100' + '00000001' + '01000001';
    expect(encode(1, segments, 19, false, header)).toEqual(
      bitsToBytes(`${header.toString(2).padStart(20, '0')}${numeric}${octet}0000`, 19),
    );
    expect(encode(1, segments, 19, true, header)).toEqual(
      bitsToBytes(
        `${header.toString(2).padStart(20, '0')}${'011100011010'}${numeric}${octet}0000`,
        19,
      ),
    );
  });
});

describe('structuredAppend() with a number of codes', () => {
  test('uses the smallest version for which the payload fits', () => {
    // Version 2-M holds 28 bytes: 20 bits for the header, 12 for the segment, and 24 characters.
    for (const [length, version] of [
      [48, 2],
      [49, 3],
    ] as const) {
      const parts = structuredAppend(fixturePayload('octet', length), {symbols: 2, mode: 'octet'});
      expect(parts).toHaveLength(2);
      expect(parts.map((part) => matrixOf(part).width)).toEqual(Array(2).fill(widthOf(version)));
    }
  });

  test('gives every code the same share of the characters', () => {
    const parts = structuredAppend('😀'.repeat(10), {symbols: 4});
    expect(parts.map((part) => [...part.payload].length)).toEqual([3, 3, 2, 2]);
  });

  test('fills the codes unevenly when only that fits the smallest version', () => {
    const text = `${'é'.repeat(24)}${'1'.repeat(40)}`;
    const parts = structuredAppend(text, {symbols: 2, segmenter: automaticSegmenter});
    expect(parts.map((part) => part.payload.length)).not.toEqual([32, 32]);
    expect(payloads(parts).join('')).toBe(text);
  });

  test.each([2, 3, 5, 8, 13, 16] as const)('joins %i parts to the payload', (symbols) => {
    for (const [mode, options] of [
      ['numeric', {}],
      ['alphanumeric', {}],
      ['octet', {eci: true}],
      ['kanji', {kanji}],
    ] as const) {
      const text = fixturePayload(mode, 777);
      const parts = structuredAppend(text, {...options, symbols});
      expect(parts).toHaveLength(symbols);
      expect(payloads(parts).join('')).toBe(text);
      expect(new Set(parts.map((part) => matrixOf(part).width)).size).toBe(1);
    }
  });

  test('gives one code per character for a payload with fewer characters than codes', () => {
    expect(payloads(structuredAppend('a😀b', {symbols: 5}))).toEqual(['a', '😀', 'b']);
  });

  test.each(['', 'a', '😀', '漢', 0])('gives a plain QR code for %j', (payload) => {
    const parts = structuredAppend(payload, {symbols: 4, kanji});
    expect(payloads(parts)).toEqual([String(payload)]);
    expect(matrixOf(parts[0]!)).toEqual(qrcode(String(payload)).kanji(kanji).matrix());
  });

  test('accepts a safe integer', () => {
    expect(payloads(structuredAppend(1234567890, {symbols: 3}))).toEqual(['1234', '567', '890']);
  });
});

describe('structuredAppend() with a version', () => {
  test('uses as few codes as possible', () => {
    // Version 1-M holds 14 bytes in one code, and 12 with a structured append header.
    for (const [length, count] of [
      [14, 1],
      [15, 2],
      [24, 2],
      [25, 3],
      [192, 16],
    ] as const) {
      const text = fixturePayload('octet', length);
      const parts = structuredAppend(text, {version: 1, mode: 'octet'});
      expect(parts).toHaveLength(count);
      expect(payloads(parts).join('')).toBe(text);
      expect(matrixOf(parts[0]!).width).toBe(21);
    }
  });

  test('gives a plain QR code when one is enough', () => {
    const [part, ...rest] = structuredAppend('hello', {version: 3, eci: true, mask: 2});
    expect(rest).toEqual([]);
    expect(matrixOf(part!)).toEqual(qrcode('hello').version(3).eci(true).mask(2).matrix());
  });

  test('rejects a payload that needs more than 16 codes', () => {
    const error = errorOf(() =>
      structuredAppend(fixturePayload('octet', 193), {version: 1, mode: 'octet'}),
    );
    expect(error).toMatchObject({code: 'PAYLOAD_TOO_LARGE', details: {version: 1}});
  });
});

describe('structuredAppend() limits', () => {
  test('splits the largest payload, which is far beyond one code', () => {
    const digits = 16 * 7083;
    const options = {version: 40, errorCorrectionLevel: 'L'} as const;
    const parts = structuredAppend('7'.repeat(digits), options);
    expect(parts.map((part) => part.payload.length)).toEqual(Array(16).fill(7083));
    expect(errorOf(() => structuredAppend('7'.repeat(digits + 1), options)).code).toBe(
      'PAYLOAD_TOO_LARGE',
    );
  });

  test('holds the documented number of bytes', () => {
    const options = {version: 40, errorCorrectionLevel: 'L'} as const;
    expect(structuredAppend('a'.repeat(47_216), options)).toHaveLength(16);
    expect(errorOf(() => structuredAppend('a'.repeat(47_217), options)).code).toBe(
      'PAYLOAD_TOO_LARGE',
    );
  });

  test('rejects oversized payloads before segmenting them', () => {
    const segmenter = vi.fn(automaticSegmenter);
    const error = errorOf(() =>
      structuredAppend('a'.repeat(16 * MAX_PAYLOAD_LENGTH + 1), {symbols: 2, segmenter}),
    );
    expect(error).toMatchObject({code: 'PAYLOAD_TOO_LARGE', details: {}});
    expect(segmenter).not.toHaveBeenCalled();
  });
});

describe('structuredAppend() segments', () => {
  const mixed = `ABC-${'1'.repeat(60)}-grüße-${'漢字'.repeat(12)}-END`;

  test('segments the whole payload once per version group', () => {
    const segmenter = vi.fn(automaticSegmenter);
    const parts = structuredAppend(mixed.repeat(12), {symbols: 2, segmenter, kanji});
    expect(payloads(parts).join('')).toBe(mixed.repeat(12));
    expect(
      segmenter.mock.calls.map(([payload, {version}]) => [String(payload).length, version]),
    ).toEqual([1, 10].map((version) => [mixed.length * 12, version]));
    // Rendering does not segment again.
    parts.forEach(matrixOf);
    expect(segmenter).toHaveBeenCalledTimes(2);
  });

  test('segments once for a pinned version', () => {
    const segmenter = vi.fn(automaticSegmenter);
    structuredAppend(mixed.repeat(8), {version: 10, segmenter, kanji});
    expect(segmenter).toHaveBeenCalledOnce();
  });

  test('keeps Kanji segments away from an ECI, which would change their meaning', () => {
    const segmenter = vi.fn(automaticSegmenter);
    structuredAppend(mixed, {symbols: 2, segmenter, kanji, eci: true});
    expect(segmenter).toHaveBeenLastCalledWith(mixed, {version: 1, eci: true});
  });

  test('ignores the segmenter in an explicit mode and rejects invalid segments', () => {
    const segmenter = vi.fn(() => [{mode: 'octet' as const, payload: 'other'}]);
    structuredAppend('12345', {symbols: 2, mode: 'numeric', segmenter});
    expect(segmenter).not.toHaveBeenCalled();
    expect(errorOf(() => structuredAppend('12345', {symbols: 2, segmenter})).code).toBe(
      'INVALID_PAYLOAD',
    );
  });
});

describe('structuredAppend() validation', () => {
  test.each<readonly [options: object, field: string]>([
    [{}, 'structuredAppend.symbols'],
    [{symbols: 1}, 'structuredAppend.symbols'],
    [{symbols: 17}, 'structuredAppend.symbols'],
    [{symbols: 2.5}, 'structuredAppend.symbols'],
    [{symbols: '4'}, 'structuredAppend.symbols'],
    [{symbols: 4, version: 10}, 'structuredAppend.symbols'],
    [{version: 0}, 'version'],
    [{version: 41}, 'version'],
    [{symbols: 2, symbol: microQR()}, 'symbol'],
    [{symbols: 2, mask: 8}, 'mask'],
    [{symbols: 2, eci: 1}, 'eci'],
    [{symbols: 2, errorCorrectionLevel: 'X'}, 'errorCorrectionLevel'],
    [{symbols: 2, segmenter: 'auto'}, 'segmenter'],
    [{symbols: 2, kanji: {}}, 'kanji'],
    [{symbols: 2, mode: 'kanji'}, 'kanji'],
    ...INVALID_MODES.map((mode) => [{symbols: 2, mode}, 'mode'] as const),
  ])('rejects the options %j', (options, field) => {
    const error = errorOf(() => structuredAppend('payload', options as never));
    expect(error.code).toBe('INVALID_OPTIONS');
    expect(error.details.field).toBe(field);
  });

  test.each([undefined, null, {}, -1, 1.5, 'a\ud83d', '\ude00a'])(
    'rejects the payload %j',
    (payload) => {
      expect(errorOf(() => structuredAppend(payload as never, {symbols: 2})).code).toBe(
        'INVALID_PAYLOAD',
      );
    },
  );

  test('rejects a payload that the mode cannot encode', () => {
    expect(errorOf(() => structuredAppend('abc', {symbols: 2, mode: 'numeric'})).code).toBe(
      'INVALID_PAYLOAD',
    );
  });
});

describe('structured append parts', () => {
  const options = {
    symbols: 2,
    errorCorrectionLevel: 'H',
    mode: 'octet',
    mask: 3,
    eci: true,
  } as const;
  const [part] = structuredAppend('structured append', options);
  const {payload, matrix} = part!;

  test('keep the options of the sequence', () => {
    const builder = qrcode(payload).options(matrix);
    const expected = builder.matrix();
    expect(
      builder.errorCorrectionLevel('H').mode('octet').mask(3).eci(true).version(2).matrix(),
    ).toEqual(expected);
    expect(builder.errorCorrectionLevel().matrix()).toEqual(expected);
  });

  test.each([
    ['errorCorrectionLevel', 'L'],
    ['mode', 'auto'],
    ['mode', 'alphanumeric'],
    ['version', 5],
    ['mask', 0],
    ['eci', false],
    ['segmenter', automaticSegmenter],
    ['kanji', kanji],
  ])('reject the conflicting option %s %s', (field, value) => {
    const conflicting = {...matrix, [field]: value} as QRCodeMatrixOptions;
    const error = errorOf(() => qrcode(payload).options(conflicting).matrix());
    expect(error).toMatchObject({code: 'INVALID_OPTIONS', details: {field, value}});
  });

  test('reject the default level of the builder when only the symbol is used', () => {
    const error = errorOf(() => qrcode(payload).symbol(matrix.symbol).matrix());
    expect(error).toMatchObject({
      code: 'INVALID_OPTIONS',
      details: {field: 'errorCorrectionLevel', value: 'M'},
    });
  });

  test('reject another payload', () => {
    expect(errorOf(() => qrcode('other').options(matrix).matrix()).code).toBe('INVALID_PAYLOAD');
  });
});

describe('structured append types', () => {
  test('describe parts and options', () => {
    expectTypeOf(structuredAppend).returns.toEqualTypeOf<readonly QRCodeStructuredAppendPart[]>();
    expectTypeOf<QRCodeStructuredAppendPart['matrix']>().toEqualTypeOf<QRCodeSymbolMatrixOptions>();
    expectTypeOf<{version: QRCodeVersion}>().toMatchTypeOf<QRCodeStructuredAppendOptions>();
    expectTypeOf<QRCodeStructuredAppendOptions['errorCorrectionLevel']>().toEqualTypeOf<
      QRCodeErrorCorrectionLevel | undefined
    >();
  });
});

// Compile-time failures belong outside executed tests.
function optionTypeChecks() {
  // @ts-expect-error The options are required.
  structuredAppend('text');
  // @ts-expect-error Either the number of codes or the version is required.
  structuredAppend('text', {errorCorrectionLevel: 'H'});
  // @ts-expect-error The number of codes and the version exclude each other.
  structuredAppend('text', {symbols: 2, version: 10});
  // @ts-expect-error A sequence has at least 2 codes.
  structuredAppend('text', {symbols: 1});
  // @ts-expect-error A sequence has at most 16 codes.
  structuredAppend('text', {symbols: 17});
  // @ts-expect-error Micro QR has no structured append.
  structuredAppend('text', {symbols: 2, symbol: microQR()});
}
void optionTypeChecks;
