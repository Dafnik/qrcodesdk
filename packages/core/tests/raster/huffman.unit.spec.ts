import {describe, expect, test} from 'vitest';

import {BitWriter} from '../../src/raster/bit-writer';
import {codeLengthCodeCount, repeatBits, runLengthCodeLengths} from '../../src/raster/huffman';

/** Expands run-length tokens back into code lengths, as a Deflate or VP8L decoder does. */
function expand(tokens: readonly number[], repeatsLastNonZero: boolean): number[] {
  const lengths: number[] = [];
  let lastNonZero = 8;
  for (let index = 0; index < tokens.length; index += 2) {
    const symbol = tokens[index]!;
    const extra = tokens[index + 1]!;
    if (symbol < 16) {
      lengths.push(symbol);
      if (symbol !== 0) lastNonZero = symbol;
    } else if (symbol === 16) {
      const value = repeatsLastNonZero ? lastNonZero : lengths[lengths.length - 1]!;
      lengths.push(...new Array<number>(3 + extra).fill(value));
    } else {
      lengths.push(...new Array<number>((symbol === 17 ? 3 : 11) + extra).fill(0));
    }
  }
  return lengths;
}

describe('runLengthCodeLengths', () => {
  const LENGTHS = [
    [8, 8, 8, 8, 8, 0, 0, 0, 0, 5, 5],
    [3, 3, 3, 3, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3],
    [...new Array<number>(150).fill(0), 7, ...new Array<number>(12).fill(0), 1, 1],
    [2],
  ];

  test.each(LENGTHS.flatMap((lengths) => [true, false].map((vp8l) => [lengths, vp8l] as const)))(
    'round-trips %j (VP8L: %s)',
    (lengths, vp8l) => {
      const [tokens, frequencies] = runLengthCodeLengths(Uint8Array.from(lengths), vp8l);
      expect(expand(tokens, vp8l)).toEqual(lengths);
      const counted = new Uint32Array(19);
      for (let index = 0; index < tokens.length; index += 2) counted[tokens[index]!]!++;
      expect(frequencies).toEqual(counted);
    },
  );

  test('repeats the initial length 8 and the last non-zero length only in VP8L', () => {
    expect(runLengthCodeLengths(Uint8Array.of(8, 8, 8), true)[0]).toEqual([16, 0]);
    expect(runLengthCodeLengths(Uint8Array.of(8, 8, 8), false)[0]).toEqual([8, 0, 8, 0, 8, 0]);
    expect(runLengthCodeLengths(Uint8Array.of(4, 0, 0, 4, 4, 4), true)[0]).toEqual([
      4, 0, 0, 0, 0, 0, 16, 0,
    ]);
    expect(runLengthCodeLengths(Uint8Array.of(4, 0, 0, 4, 4, 4), false)[0]).toEqual([
      4, 0, 0, 0, 0, 0, 4, 0, 4, 0, 4, 0,
    ]);
  });

  test('gives the extra bits of the repeat symbols', () => {
    expect([0, 15, 16, 17, 18].map(repeatBits)).toEqual([0, 0, 2, 3, 7]);
  });

  test('leaves out trailing zero code length code lengths, keeping at least 4', () => {
    const order = [3, 2, 1, 0, 4, 5];
    expect(codeLengthCodeCount(Uint8Array.of(1, 1, 0, 0, 2, 0), order)).toBe(5);
    expect(codeLengthCodeCount(new Uint8Array(6), order)).toBe(4);
  });
});

describe('BitWriter', () => {
  test('writes bits least significant first and pads with zeros', () => {
    const writer = new BitWriter([0x42, 0x1ff]);
    expect(writer.write(0b101, 3)).toBe(3);
    expect(writer.write(0b11, 2)).toBe(5);
    // Pads to a whole byte, then appends one.
    expect(writer.write(0, 3)).toBe(0);
    writer.push(0xaa);
    expect(writer.write(0x1ff, 9)).toBe(1);
    expect(writer.write(0, 7)).toBe(0);
    expect([...writer.finish()]).toEqual([0x42, 0xff, 0b11101, 0xaa, 0xff, 1]);
  });

  test('flushes no extra byte when the last byte is complete', () => {
    const writer = new BitWriter();
    writer.write(0xabcd, 16);
    writer.write(0, 7);
    expect([...writer.finish()]).toEqual([0xcd, 0xab]);
  });

  test('grows beyond its initial capacity', () => {
    const writer = new BitWriter();
    for (let index = 0; index < 10_000; index++) writer.push(index);
    expect(writer.finish()).toEqual(Uint8Array.from({length: 10_000}, (_, index) => index));
  });
});
