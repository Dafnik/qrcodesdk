import {describe, expect, test} from 'vite-plus/test';

import {kanji} from '../../src/kanji';
import {type QRCodeKanjiLookup, resolveKanjiLookup} from '../../src/matrix/kanji';
import {
  ECI_UTF8_BIT_LENGTH,
  MODE_ALPHANUMERIC,
  MODE_KANJI,
  MODE_NUMERIC,
  MODE_OCTET,
  encodeUTF8,
  validatePayload,
} from '../../src/matrix/mode';
import {MODES_MAP} from '../../src/matrix/mode';
import {createSingleSegment, getSegmentsBitLength} from '../../src/matrix/segments';
import type {QRCodeEncodedSegment} from '../../src/matrix/types';
import {automaticSegmenter} from '../../src/segmenter';
import type {QRCodePayload, QRCodeVersion} from '../../src/types';
import {kanjiModeValues} from '../helpers';

const KANJI_LOOKUP = resolveKanjiLookup(kanji)!;

function optimizeSegments(
  payload: QRCodePayload,
  version: QRCodeVersion,
  eci: boolean,
  withKanji = false,
) {
  return automaticSegmenter(payload, withKanji ? {version, eci, kanji} : {version, eci}).map(
    ({mode, payload}) => createSingleSegment(MODES_MAP[mode], payload, KANJI_LOOKUP)!,
  );
}

const MODES = [MODE_NUMERIC, MODE_ALPHANUMERIC, MODE_OCTET, MODE_KANJI] as const;

describe('mixed-mode segmentation', () => {
  test.each([1, 9, 10, 26, 27, 40] as const)(
    'preserves numeric segments across character-count boundaries at version %s',
    (version) => {
      for (const payload of ['', '0', '000001', 0, 123456, '0123456789'.repeat(100)]) {
        for (const eci of [false, true]) {
          const segments = optimizeSegments(payload, version, eci);
          expect(segments).toEqual([{mode: MODE_NUMERIC, payload: String(payload)}]);
          expect(getSegmentsBitLength(version, segments, eci)).toBe(
            getSegmentsBitLength(version, [{mode: MODE_NUMERIC, payload: String(payload)}], false),
          );
        }
      }
    },
  );

  test.each([1, 10, 27] as const)(
    'optimizes numeric, alphanumeric, and octet runs for version group starting at %s',
    (version) => {
      const segments = optimizeSegments('ABCDE12345678?A1A', version, true);

      expect(segments).toEqual(
        version < 27
          ? [
              {mode: MODE_ALPHANUMERIC, payload: 'ABCDE'},
              {mode: MODE_NUMERIC, payload: '12345678'},
              {mode: MODE_OCTET, payload: [0x3f, 0x41, 0x31, 0x41]},
            ]
          : [
              {mode: MODE_ALPHANUMERIC, payload: 'ABCDE12345678'},
              {mode: MODE_OCTET, payload: [0x3f, 0x41, 0x31, 0x41]},
            ],
      );
    },
  );

  test('does not switch modes when segment headers cost more than they save', () => {
    expect(optimizeSegments('ABCDE12FGHIJ', 1, false)).toEqual([
      {mode: MODE_ALPHANUMERIC, payload: 'ABCDE12FGHIJ'},
    ]);
    expect(optimizeSegments('abc12def', 1, false)).toEqual([
      {mode: MODE_OCTET, payload: [0x61, 0x62, 0x63, 0x31, 0x32, 0x64, 0x65, 0x66]},
    ]);
  });

  test('preserves pure-mode, number, leading-zero, empty, and Unicode inputs', () => {
    expect(optimizeSegments(12345, 1, false)).toEqual([{mode: MODE_NUMERIC, payload: '12345'}]);
    expect(optimizeSegments('00123', 1, false)).toEqual([{mode: MODE_NUMERIC, payload: '00123'}]);
    expect(optimizeSegments('HELLO WORLD', 1, false)).toEqual([
      {mode: MODE_ALPHANUMERIC, payload: 'HELLO WORLD'},
    ]);
    expect(optimizeSegments('hello', 1, false)).toEqual([
      {mode: MODE_OCTET, payload: [0x68, 0x65, 0x6c, 0x6c, 0x6f]},
    ]);
    expect(optimizeSegments('', 1, false)).toEqual([{mode: MODE_NUMERIC, payload: ''}]);
    expect(optimizeSegments('AB✅🚀1234567890', 1, false)).toEqual([
      {mode: MODE_OCTET, payload: encodeUTF8('AB✅🚀')},
      {mode: MODE_NUMERIC, payload: '1234567890'},
    ]);
    expect(optimizeSegments('\ud800', 1, false)).toEqual([
      {mode: MODE_OCTET, payload: [0xef, 0xbf, 0xbd]},
    ]);
  });

  test('uses Kanji segments only with the Kanji table', () => {
    expect(optimizeSegments('東京タワー', 1, false)).toEqual([
      {mode: MODE_OCTET, payload: encodeUTF8('東京タワー')},
    ]);
    expect(optimizeSegments('東京タワー', 1, false, true)).toEqual([
      {mode: MODE_KANJI, payload: kanjiModeValues('東京タワー')},
    ]);
    expect(optimizeSegments('東京タワー 333m 🗼', 1, false, true)).toEqual([
      {mode: MODE_KANJI, payload: kanjiModeValues('東京タワー')},
      {mode: MODE_OCTET, payload: encodeUTF8(' 333m 🗼')},
    ]);
    expect(optimizeSegments('ABC東京12345678', 1, false, true)).toEqual([
      {mode: MODE_ALPHANUMERIC, payload: 'ABC'},
      {mode: MODE_KANJI, payload: kanjiModeValues('東京')},
      {mode: MODE_NUMERIC, payload: '12345678'},
    ]);
  });

  test('never combines octet and Kanji segments with ECI', () => {
    expect(optimizeSegments('東京タワー 333m 🗼', 1, true, true)).toEqual([
      {mode: MODE_OCTET, payload: encodeUTF8('東京タワー 333m 🗼')},
    ]);
    expect(optimizeSegments('ü12345678東京', 1, true, true)).toEqual([
      {mode: MODE_OCTET, payload: encodeUTF8('ü')},
      {mode: MODE_NUMERIC, payload: '12345678'},
      {mode: MODE_OCTET, payload: encodeUTF8('東京')},
    ]);
    expect(optimizeSegments('ABC東京12345678', 1, true, true)).toEqual([
      {mode: MODE_ALPHANUMERIC, payload: 'ABC'},
      {mode: MODE_KANJI, payload: kanjiModeValues('東京')},
      {mode: MODE_NUMERIC, payload: '12345678'},
    ]);
    // One octet segment is shorter than alternating Kanji and alphanumeric segments.
    expect(optimizeSegments('東A京B東C', 1, true, true)).toEqual([
      {mode: MODE_OCTET, payload: encodeUTF8('東A京B東C')},
    ]);
  });

  test('matches a brute-force minimum with Kanji characters', () => {
    const alphabet = ['1', 'A', 'a', '漢', '✅'];
    for (const eci of [false, true]) {
      for (const version of [1, 10, 27] as const) {
        for (let length = 1; length <= 4; length++) {
          for (const input of stringsOfLength(alphabet, length)) {
            expect(
              getSegmentsBitLength(version, optimizeSegments(input, version, eci, true), eci),
              `${eci}:${version}: ${input}`,
            ).toBe(bruteForceMinimumBitLength(input, version, eci, KANJI_LOOKUP));
          }
        }
      }
    }
  });

  test('matches a brute-force minimum for short inputs', () => {
    const alphabet = ['1', 'A', 'a'];
    for (const eci of [false, true]) {
      for (const version of [1, 10, 27] as const) {
        for (let length = 1; length <= 5; length++) {
          for (const input of stringsOfLength(alphabet, length)) {
            const optimized = optimizeSegments(input, version, eci);
            expect(
              getSegmentsBitLength(version, optimized, eci),
              `${eci}:${version}: ${input}`,
            ).toBe(bruteForceMinimumBitLength(input, version, eci));
          }
        }
      }
    }
  });
});

function bruteForceMinimumBitLength(
  input: string,
  version: QRCodeVersion,
  eci: boolean,
  kanjiLookup?: QRCodeKanjiLookup,
): number {
  const characters = Array.from(input);
  const cache = new Map<string, number>();

  // With ECI, a segmentation has either octet or Kanji segments.
  const visit = (start: number, hasUTF8ECI: boolean, hasKanji: boolean): number => {
    if (start === characters.length) return 0;
    const key = `${start}:${hasUTF8ECI}:${hasKanji}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;

    let best = Number.POSITIVE_INFINITY;
    for (let end = start + 1; end <= characters.length; end++) {
      const text = characters.slice(start, end).join('');
      for (const mode of MODES) {
        if (mode === MODE_KANJI && (!kanjiLookup || (eci && hasUTF8ECI))) continue;
        if (mode === MODE_OCTET && eci && hasKanji) continue;
        const encoded = validatePayload(mode, text, kanjiLookup);
        if (encoded === undefined) continue;
        const segment = {mode, payload: encoded} satisfies QRCodeEncodedSegment;
        const introducesUTF8ECI = mode === MODE_OCTET && !hasUTF8ECI;
        const segmentBitLength =
          getSegmentsBitLength(version, [segment], eci) -
          (eci && mode === MODE_OCTET && !introducesUTF8ECI ? ECI_UTF8_BIT_LENGTH : 0);
        best = Math.min(
          best,
          segmentBitLength +
            visit(end, hasUTF8ECI || mode === MODE_OCTET, hasKanji || mode === MODE_KANJI),
        );
      }
    }

    cache.set(key, best);
    return best;
  };

  return visit(0, false, false);
}

function* stringsOfLength(alphabet: readonly string[], length: number): Generator<string> {
  const indices = Array(length).fill(0) as number[];
  while (true) {
    yield indices.map((index) => alphabet[index]!).join('');
    let cursor = length - 1;
    while (cursor >= 0 && indices[cursor] === alphabet.length - 1) {
      indices[cursor] = 0;
      cursor--;
    }
    if (cursor < 0) return;
    indices[cursor]!++;
  }
}
