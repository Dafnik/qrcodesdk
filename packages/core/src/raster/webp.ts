import {BitWriter} from './bit-writer';
import {assertRasterDimensions} from './dimensions';
import {
  MAX_CODE_LENGTH,
  MAX_CODE_LENGTH_CODE_LENGTH,
  huffmanCodeLengths,
  reversedCanonicalCodes,
  runLengthCodeLengths,
  writeCodeLengthCode,
  writeCodeLengthTokens,
} from './huffman';
import {type RGBAImage, pixelWords} from './types';

// The 40 distance prefix codes reach 2^20, and the first 120 distance codes name nearby pixels.
const MAX_COPY_DISTANCE = (1 << 20) - 120;
const WINDOW_MASK = (1 << 20) - 1;
const HASH_BITS = 16;
const CODE_LENGTH_ORDER = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
// The shifts of the green, red, blue, and alpha bytes of a pixel, in the order of their codes.
const CHANNEL_SHIFTS = [8, 16, 0, 24];

/** Codes and code lengths of a prefix code. */
type PrefixCode = readonly [codes: Uint16Array, lengths: Uint8Array];

/**
 * Encodes RGBA pixels as a lossless WebP (VP8L) image. Images with up to 256 colors use the
 * color-indexing transform, and repeated rows become backward references to the row above.
 */
export function encodeWebP({width, height, data}: RGBAImage): Uint8Array {
  assertRasterDimensions('WebP', width, height, 16_384);
  const [bytes, words] = pixelWords({width, height, data});
  const [colors, alphaIsUsed] = collectColors(bytes, words);

  // A RIFF file with a `WEBP` form and one `VP8L` chunk. The sizes are filled in at the end.
  const writer = new BitWriter(
    [...'RIFF    WEBPVP8L    '].map((character) => character.charCodeAt(0)),
  );
  // The signature, the image size, whether alpha is used, and version 0.
  writer.write(0x2f, 8);
  writer.write((width - 1) | ((height - 1) << 14), 28);
  writer.write(alphaIsUsed, 4);

  let xsize = width;
  let pixels: Int32Array;
  if (colors) {
    // Hermes does not read iterables in typed array constructors: a `Set` gives an empty array.
    const palette = new Int32Array(new Uint32Array(Array.from(colors)).sort().buffer);
    // A color-indexing transform. The color table is stored as differences between entries, in
    // an image without a color cache.
    writer.write(7 | ((palette.length - 1) << 3), 12);
    writeEntropyCodedImage(
      writer,
      palette.map((color, index) => subtractPixels(color, index && palette[index - 1]!)),
      palette.length,
    );
    // Up to 16 colors pack several indices into one pixel.
    const bits = palette.length > 16 ? 0 : palette.length > 4 ? 1 : palette.length > 2 ? 2 : 3;
    xsize = (width + (1 << bits) - 1) >> bits;
    pixels = bundlePixels(bytes, words, width, xsize * height, palette, bits);
  } else {
    // A subtract-green transform.
    writer.write(5, 3);
    pixels = new Int32Array(words.length);
    for (let index = 0; index < pixels.length; index++) {
      const pixel = colorAt(bytes, index);
      const green = (pixel >>> 8) & 0xff;
      pixels[index] =
        (pixel & 0xff00ff00) |
        (((((pixel >>> 16) & 0xff) - green) & 0xff) << 16) |
        ((pixel - green) & 0xff);
    }
  }
  // No more transforms, no color cache, and one prefix code group for the whole image.
  writer.write(0, 3);
  writeEntropyCodedImage(writer, pixels, xsize);
  writer.write(0, 7);

  // The chunk is padded to an even length.
  const length = writer.length - 20;
  if (length & 1) writer.push(0);
  const result = writer.finish();
  for (let index = 0; index < 4; index++) {
    result[4 + index] = (result.length - 8) >> (index * 8);
    result[16 + index] = length >> (index * 8);
  }
  return result;
}

/**
 * Collects the colors unless there are more than 256, and checks for transparent pixels. The colors
 * are signed integers, which are small integers for opaque colors.
 */
function collectColors(
  bytes: RGBAImage['data'],
  words: Int32Array,
): [colors: Set<number> | undefined, alphaIsUsed: number] {
  let colors: Set<number> | undefined = new Set();
  let alphaIsUsed = 0;
  for (let index = 0, previous = ~words[0]!; index < words.length; index++) {
    // Pixels repeat in runs, so each run is read once.
    if (words[index] === previous) continue;
    previous = words[index]!;
    const color = colorAt(bytes, index);
    if (color >>> 24 !== 255) alphaIsUsed = 1;
    if (colors && colors.add(color).size > 256) colors = undefined;
  }
  return [colors, alphaIsUsed];
}

/**
 * Replaces pixels with palette indices in the green channel of `length` pixels, packing `8 >>
 * bits` bits each.
 */
function bundlePixels(
  bytes: RGBAImage['data'],
  words: Int32Array,
  width: number,
  length: number,
  palette: Int32Array,
  bits: number,
): Int32Array {
  const indices = new Map(Array.from(palette, (color, index) => [color, index]));
  const bundled = new Int32Array(length);
  let previous = ~words[0]!;
  let previousIndex = 0;
  for (let source = 0, target = 0; target < length; source += width) {
    for (let x = 0; x < width; target++) {
      // Opaque black with the indices in the green channel.
      let packed = 0xff000000 | 0;
      for (let shift = 8; shift < 16 && x < width; shift += 8 >> bits, x++) {
        if (words[source + x] !== previous) {
          previous = words[source + x]!;
          previousIndex = indices.get(colorAt(bytes, source + x))!;
        }
        packed |= previousIndex << shift;
      }
      bundled[target] = packed;
    }
  }
  return bundled;
}

/** Returns the pixel at `index` with alpha in the top byte, as a signed integer. */
function colorAt(bytes: RGBAImage['data'], index: number): number {
  const offset = index * 4;
  return (
    (bytes[offset + 3]! << 24) |
    (bytes[offset]! << 16) |
    (bytes[offset + 1]! << 8) |
    bytes[offset + 2]!
  );
}

function subtractPixels(left: number, right: number): number {
  // Subtracts each byte modulo 256: the high bits are set on the left and cleared on the right, so
  // no byte borrows from the next one, and are fixed afterwards.
  return ((left | 0x80808080) - (right & 0x7f7f7f7f)) ^ ((left ^ ~right) & 0x80808080);
}

/** Writes the prefix codes and pixels of an image, after the bits that describe it. */
function writeEntropyCodedImage(writer: BitWriter, pixels: Int32Array, xsize: number): void {
  const tokens = findBackwardReferences(pixels, xsize);
  // The green code also codes the 24 length prefixes, and the distance code has 40 prefixes.
  const histograms = [280, 256, 256, 256, 40].map((size) => new Uint32Array(size));
  for (let index = 0; index < tokens.length; index += 2) {
    const length = tokens[index]!;
    const value = tokens[index + 1]!;
    if (length) {
      histograms[0]![256 + prefixSymbol(length)]!++;
      histograms[4]![prefixSymbol(value)]!++;
    } else {
      for (let code = 0; code < 4; code++) {
        histograms[code]![(value >>> CHANNEL_SHIFTS[code]!) & 0xff]!++;
      }
    }
  }
  const codes = histograms.map((histogram) => writePrefixCode(writer, histogram));
  const writeSymbol = (code: PrefixCode, symbol: number) =>
    writer.write(code[0][symbol]!, code[1][symbol]!);
  for (let index = 0; index < tokens.length; index += 2) {
    const length = tokens[index]!;
    const value = tokens[index + 1]!;
    if (length) {
      writePrefixed(writer, codes[0]!, 256, length);
      writePrefixed(writer, codes[4]!, 0, value);
    } else {
      for (let code = 0; code < 4; code++) {
        writeSymbol(codes[code]!, (value >>> CHANNEL_SHIFTS[code]!) & 0xff);
      }
    }
  }
}

/**
 * The prefix code symbol of a length or distance: small values are their own symbol, and larger
 * ones use their highest two bits.
 */
function prefixSymbol(value: number): number {
  const offset = value - 1;
  if (offset < 4) return offset;
  const highestBit = 31 - Math.clz32(offset);
  return 2 * highestBit + ((offset >>> (highestBit - 1)) & 1);
}

/** Writes the prefix code symbol of a length or distance, then its extra bits. */
function writePrefixed(writer: BitWriter, code: PrefixCode, offset: number, value: number): void {
  const symbol = prefixSymbol(value);
  writer.write(code[0][offset + symbol]!, code[1][offset + symbol]!);
  if (symbol > 3) {
    const bits = (symbol - 2) >> 1;
    writer.write((value - 1) & ((1 << bits) - 1), bits);
  }
}

/**
 * Greedy LZ77 over the pixel stream. Tokens are `[0, pixel]` literals or `[length, distance
 * code]` copies.
 */
function findBackwardReferences(pixels: Int32Array, xsize: number): number[] {
  const count = pixels.length;
  const tokens: number[] = [];
  const head = new Int32Array(1 << HASH_BITS).fill(-1);
  const chain = new Int32Array(Math.min(count, WINDOW_MASK + 1));
  // Hashes two pixels; matches are verified pixel by pixel.
  const hashAt = (position: number) =>
    (Math.imul(pixels[position]!, 0x1e35a7bd) ^ Math.imul(pixels[position + 1]!, 0x5bd1e995)) >>>
    (32 - HASH_BITS);
  const insert = (position: number) => {
    if (position + 1 >= count) return;
    const hash = hashAt(position);
    chain[position & WINDOW_MASK] = head[hash]!;
    head[hash] = position;
  };

  for (let position = 0; position < count;) {
    // Copies are at most 4096 pixels long.
    const maxLength = Math.min(4096, count - position);
    let bestLength = 0;
    let bestDistance = 0;
    const consider = (distance: number) => {
      const source = position - distance;
      // Only a longer match counts, which needs the pixel after the best length to match.
      if (pixels[source + bestLength] !== pixels[position + bestLength]) return;
      let length = 0;
      while (length < maxLength && pixels[source + length] === pixels[position + length]) length++;
      if (length > bestLength) {
        bestLength = length;
        bestDistance = distance;
      }
    };
    // Repeated rows and runs are the most common matches, and have the shortest distance codes.
    if (xsize <= position) consider(xsize);
    if (bestLength < maxLength && position > 0) consider(1);
    if (bestLength < maxLength && position + 1 < count) {
      let candidate = head[hashAt(position)]!;
      // Follows the hash chain for up to 32 candidates.
      for (
        let steps = 0;
        candidate >= 0 && position - candidate <= MAX_COPY_DISTANCE && steps < 32;
        steps++
      ) {
        consider(position - candidate);
        if (bestLength === maxLength) break;
        candidate = chain[candidate & WINDOW_MASK]!;
      }
    }

    // Copies need at least 3 pixels.
    if (bestLength > 2) {
      // Distance codes 1 and 2 name the pixel above and the pixel to the left.
      tokens.push(
        bestLength,
        bestDistance === xsize ? 1 : bestDistance === 1 ? 2 : bestDistance + 120,
      );
      for (let offset = 0; offset < bestLength; offset++) insert(position + offset);
      position += bestLength;
    } else {
      tokens.push(0, pixels[position]!);
      insert(position);
      position++;
    }
  }
  return tokens;
}

function writePrefixCode(writer: BitWriter, histogram: Uint32Array): PrefixCode {
  const symbols: number[] = [];
  for (let symbol = 0; symbol < histogram.length; symbol++) {
    if (histogram[symbol]! > 0) symbols.push(symbol);
  }
  const [first = 0, second = 0] = symbols;

  if (symbols.length < 3 && (first | second) < 256) {
    // A simple code: one symbol takes no bits, two symbols take one bit each. The first symbol
    // takes 1 or 8 bits.
    const lengths = new Uint8Array(histogram.length);
    writer.write(
      1 | (symbols.length > 1 ? 2 : 0) | (first > 1 ? 4 : 0) | (first << 3),
      first > 1 ? 11 : 4,
    );
    if (symbols.length > 1) {
      writer.write(second, 8);
      lengths[first] = lengths[second] = 1;
    }
    return createPrefixCode(lengths);
  }

  const lengths = huffmanCodeLengths(histogram, MAX_CODE_LENGTH);
  // A normal code, whose code lengths are run-length encoded with the code length code.
  writer.write(0, 1);
  const [tokens, frequencies] = runLengthCodeLengths(lengths, true);
  const codeLengthLengths = huffmanCodeLengths(frequencies, MAX_CODE_LENGTH_CODE_LENGTH);
  writeCodeLengthCode(writer, codeLengthLengths, CODE_LENGTH_ORDER);
  // The code lengths cover the whole alphabet.
  writer.write(0, 1);
  writeCodeLengthTokens(writer, tokens, ...createPrefixCode(codeLengthLengths));
  return createPrefixCode(lengths);
}

function createPrefixCode(lengths: Uint8Array): PrefixCode {
  let used = 0;
  for (const length of lengths) if (length) used++;
  // Decoders read a code with only one symbol without consuming bits.
  return [reversedCanonicalCodes(lengths), used > 1 ? lengths : new Uint8Array(lengths.length)];
}
