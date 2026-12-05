import {describe, expect, test} from 'vite-plus/test';

import {BitWriter} from '../../src/raster/bit-writer';
import {
  ByteBuffer,
  pushASCII,
  pushUint16BE,
  pushUint16LE,
  pushUint32BE,
  pushUint32LE,
} from '../../src/raster/byte-buffer';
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
      const {tokens, frequencies} = runLengthCodeLengths(Uint8Array.from(lengths), vp8l);
      expect(expand(tokens, vp8l)).toEqual(lengths);
      const counted = new Uint32Array(19);
      for (let index = 0; index < tokens.length; index += 2) counted[tokens[index]!]!++;
      expect(frequencies).toEqual(counted);
    },
  );

  test('repeats the initial length 8 and the last non-zero length only in VP8L', () => {
    expect(runLengthCodeLengths(Uint8Array.of(8, 8, 8), true).tokens).toEqual([16, 0]);
    expect(runLengthCodeLengths(Uint8Array.of(8, 8, 8), false).tokens).toEqual([8, 0, 8, 0, 8, 0]);
    expect(runLengthCodeLengths(Uint8Array.of(4, 0, 0, 4, 4, 4), true).tokens).toEqual([
      4, 0, 0, 0, 0, 0, 16, 0,
    ]);
    expect(runLengthCodeLengths(Uint8Array.of(4, 0, 0, 4, 4, 4), false).tokens).toEqual([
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

describe('ByteBuffer', () => {
  test('writes integers in either byte order and ASCII text', () => {
    const output = new ByteBuffer(1);
    pushUint16LE(output, 0x1234);
    pushUint16BE(output, 0x1234);
    pushUint32LE(output, 0x89abcdef);
    pushUint32BE(output, 0x89abcdef);
    pushASCII(output, 'RIFF');
    output.push(0x1ff);
    expect([...output.toUint8Array()]).toEqual([
      0x34, 0x12, 0x12, 0x34, 0xef, 0xcd, 0xab, 0x89, 0x89, 0xab, 0xcd, 0xef, 0x52, 0x49, 0x46,
      0x46, 0xff,
    ]);
  });
});

describe('BitWriter', () => {
  test('writes bits least significant first and pads with zeros', () => {
    const writer = new BitWriter();
    writer.write(0b101, 3);
    writer.write(0b11, 2);
    writer.writeBytes([0xaa]);
    writer.write(1, 1);
    expect([...writer.finish()]).toEqual([0b11101, 0xaa, 1]);
  });
});
