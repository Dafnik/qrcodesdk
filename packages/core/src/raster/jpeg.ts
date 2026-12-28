import {throwInvalid} from '../options';
import {parseQRCodeColor, resolveColor} from '../styling';
import type {QRCodeColor} from '../types';
import {BitWriter} from './bit-writer';
import {assertRasterDimensions} from './dimensions';
import {type RGBAImage, pixelWords} from './types';

export type JPEGEncodeOptions = {
  /** Quality from 1 to 100. Defaults to 92. */
  readonly quality?: number;
  /** Opaque color that transparent pixels are blended onto. Defaults to `#ffffff`. */
  readonly matte?: QRCodeColor;
};

// The zigzag scan order: the natural (row-major) index of each coefficient. It runs along the
// anti-diagonals, alternately up and down.
const ZIGZAG = new Uint8Array(64);
for (let sum = 0, index = 0; sum < 15; sum++) {
  for (let step = 0; step <= sum; step++) {
    const row = sum & 1 ? step : sum - step;
    if (row < 8 && sum - row < 8) ZIGZAG[index++] = row * 8 + sum - row;
  }
}

// The example quantization tables from ITU T.81 Annex K, in natural order.
const LUMINANCE_QUANTIZATION = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113,
  92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const CHROMINANCE_QUANTIZATION = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
];

// libjpeg's integer RGB to YCbCr conversion, scaled by 2^16: the red, green, and blue factors and
// the offset of Y, Cb, and Cr. The chroma terms add 128 and round down from just below one half, so
// they stay within 0 to 255. The luminance factors add up to 2^16, so gray pixels keep their value.
const CONVERSION = [
  19_595, 38_470, 7471, 32_768, -11_059, -21_709, 32_768, 8_421_375, 32_768, -27_439, -5329,
  8_421_375,
];

/** Validates the JPEG quality and matte color and fills in their defaults. */
export function resolveJPEGOptions(options?: JPEGEncodeOptions): Required<JPEGEncodeOptions> {
  const quality = options?.quality ?? 92;
  if (!Number.isSafeInteger(quality) || quality < 1 || quality > 100) {
    throwInvalid('quality', 'an integer from 1 to 100', quality);
  }
  const matte = resolveColor('transparency.matte', options?.matte ?? '#ffffff');
  if (parseQRCodeColor(matte)[3] !== 255) {
    throwInvalid('transparency.matte', 'an opaque color', matte);
  }
  return {quality, matte};
}

/** The JPEG options of the JPEG renderers and components. */
export type QRCodeJPEGOutputOptions = {
  /** JPEG quality from 1 to 100. Defaults to 92. */
  readonly quality?: number;
  /** Opaque color that transparent pixels are blended onto. Defaults to `#ffffff`. */
  readonly transparency?: {readonly matte?: QRCodeColor};
};

/** Validates the JPEG options of a renderer once and returns its encoder. */
export function createJPEGEncoder(
  options?: QRCodeJPEGOutputOptions,
): (image: RGBAImage) => Uint8Array {
  const resolved = resolveJPEGOptions({
    quality: options?.quality,
    matte: options?.transparency?.matte,
  });
  return (image) => encodeJPEG(image, resolved);
}

/**
 * Encodes RGBA pixels as a baseline JPEG (JFIF) image without chroma subsampling. JPEG has no
 * alpha channel, so every pixel is blended onto the opaque matte color first. Images whose
 * pixels are all gray are written with a single grayscale channel. The Huffman tables are fitted to
 * the image, so the blocks are first turned into tokens, which are written once the symbols are
 * counted.
 *
 * Blocks with the same samples share a pattern, which is transformed and tokenized once: QR codes
 * repeat a few block patterns. A pattern holds 16 sample words, then its quantized DC value, its
 * first and end token, and its number of blocks. A token is `table << 24 | symbol << 16 | extra
 * bits`, and the low nibble of the symbol is the number of extra bits. Huffman tables 0 and 1 code
 * the luminance DC and AC values, tables 2 and 3 the chrominance ones.
 *
 * The encoder uses integer arithmetic only, so it produces identical bytes in every JavaScript
 * engine.
 */
export function encodeJPEG(
  {width, height, data}: RGBAImage,
  options?: JPEGEncodeOptions,
): Uint8Array {
  assertRasterDimensions('JPEG', width, height, 65_535);
  const {quality, matte} = resolveJPEGOptions(options);

  const [pixels, gray] = blend({width, height, data}, parseQRCodeColor(matte));
  // Scales the quality 50 tables like libjpeg, and limits them to 8-bit baseline values.
  const scale = quality < 50 ? Math.floor(5000 / quality) : 200 - quality * 2;
  const tables = (
    gray ? [LUMINANCE_QUANTIZATION] : [LUMINANCE_QUANTIZATION, CHROMINANCE_QUANTIZATION]
  ).map((base) =>
    Uint8Array.from(base, (value) =>
      Math.min(255, Math.max(1, Math.floor((value * scale + 50) / 100))),
    ),
  );
  const componentCount = tables.length * 2 - 1;

  const [blocks, patterns, tokens, frequencies] = scan(pixels, width, height, tables);

  // Luminance DC and AC, then chrominance DC and AC, which both chroma components share.
  const huffman = Array.from({length: tables.length * 2}, (_, index) =>
    optimalHuffmanTable(frequencies.subarray(index << 8, (index + 1) << 8)),
  );
  // Canonical codes as `code << 5 | length`, by table and symbol, ITU T.81 Annex C.
  const codes = new Int32Array(1024);
  huffman.forEach((table, index) => {
    for (let length = 1, code = 0, next = 16; length <= 16; length++, code <<= 1) {
      for (let count = table[length - 1]!; count > 0; count--) {
        codes[(index << 8) | table[next++]!] = (code++ << 5) | length;
      }
    }
  });

  // The bytes as numbers, which `Uint8Array` reduces to their low byte. Start of image.
  const output = [0xff, 0xd8];
  /** Writes a segment: its marker, its length, and its content. */
  const segment = (marker: number, content: number[]) =>
    output.push(0xff, marker, (content.length + 2) >> 8, content.length + 2, ...content);
  // Component ids. The chroma components share the second quantization and Huffman tables.
  const components = [1, 2, 3].slice(0, componentCount);
  // A JFIF APP0 segment: version 1.01, 1:1 pixel aspect ratio, no thumbnail.
  segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  // Quantization tables, 8-bit precision, in zigzag order.
  segment(
    0xdb,
    tables.flatMap((table, index) => [
      index,
      ...Array.from(ZIGZAG, (position) => table[position]!),
    ]),
  );
  // Baseline frame header with 1 x 1 sampling.
  segment(0xc0, [
    8,
    height >> 8,
    height,
    width >> 8,
    width,
    componentCount,
    ...components.flatMap((id) => [id, 0x11, +(id > 1)]),
  ]);
  // Huffman tables. DC tables are class 0 and AC tables class 1.
  segment(
    0xc4,
    huffman.flatMap((table, index) => [((index & 1) << 4) | (index >> 1), ...table]),
  );
  // Start of scan with all components interleaved, covering coefficients 0 to 63.
  segment(0xda, [componentCount, ...components.flatMap((id) => [id, id > 1 ? 0x11 : 0]), 0, 63, 0]);

  const writer = new BitWriter(output);
  writeBlocks(writer, codes, blocks, patterns, tokens);
  // Pads the last byte with one bits, then the end of image.
  put(writer, 0x7f, 7);
  writer.push(0xff);
  writer.push(0xd9);
  return writer.finish();
}

/** Writes the DC token of every block, then the AC tokens of its pattern. */
function writeBlocks(
  writer: BitWriter,
  codes: Int32Array,
  blocks: Int32Array,
  patterns: readonly number[],
  tokens: readonly number[],
): void {
  for (let index = 0; index < blocks.length; index += 2) {
    writeToken(writer, codes, blocks[index]!);
    const pattern = blocks[index + 1]!;
    const end = patterns[pattern + 18]!;
    for (let token = patterns[pattern + 17]!; token < end; token++) {
      writeToken(writer, codes, tokens[token]!);
    }
  }
}

/**
 * Writes up to 16 bits most significant bit first, and stuffs a zero byte after every `0xff` byte.
 * Bits above `count` are never read again. They are cleared above the 24 bits that can be pending,
 * which keeps the value a small integer that engines store unboxed.
 */
function put(writer: BitWriter, value: number, length: number): void {
  writer.bits = ((writer.bits << length) | value) & 0xffffff;
  for (writer.count += length; writer.count > 7;) {
    const byte = (writer.bits >>> (writer.count -= 8)) & 0xff;
    writer.push(byte);
    if (byte === 0xff) writer.push(0);
  }
}

/** Writes a token's Huffman code, then its extra bits. */
function writeToken(writer: BitWriter, codes: Int32Array, token: number): void {
  const code = codes[token >>> 16]!;
  put(writer, code >>> 5, code & 31);
  put(writer, token & 0xffff, (token >>> 16) & 15);
}

/**
 * Blends every pixel onto the matte color and returns packed `0xRRGGBB` values, and whether they
 * are all gray.
 */
function blend(image: RGBAImage, matte: readonly number[]): [pixels: Uint32Array, gray: boolean] {
  const [bytes, words] = pixelWords(image);
  const pixels = new Uint32Array(words.length);
  let gray = true;
  // Pixels repeat in runs, so each run is blended once. The first pixel differs from `~` itself.
  let previous = ~words[0]!;
  let pixel = 0;
  for (let index = 0; index < words.length; index++) {
    if (words[index] !== previous) {
      previous = words[index]!;
      const alpha = bytes[index * 4 + 3]!;
      pixel = 0;
      for (let channel = 0; channel < 3; channel++) {
        const value = bytes[index * 4 + channel]!;
        pixel =
          (pixel << 8) |
          (alpha < 255 ? (value * alpha + matte[channel]! * (255 - alpha) + 127) / 255 : value);
      }
      if (pixel !== (pixel & 0xff) * 0x10101) gray = false;
    }
    pixels[index] = pixel;
  }
  return [pixels, gray];
}

/**
 * Turns every block into its DC token and a pattern, and counts the Huffman symbols. The patterns
 * are stored in `patterns`, and their AC tokens in `tokens`.
 */
function scan(
  pixels: Uint32Array,
  width: number,
  height: number,
  tables: readonly Uint8Array[],
): [Int32Array, number[], number[], Uint32Array] {
  const rowLength = Math.ceil(width / 8) * 8;
  // Samples of one row of blocks per component, with the edges repeated to whole blocks.
  const samples = Array.from({length: tables.length * 2 - 1}, () => new Uint8Array(rowLength * 8));
  const words = samples.map(({buffer}) => new Int32Array(buffer));
  const blockCount = (rowLength / 8) * Math.ceil(height / 8) * samples.length;
  // The DC token and the pattern of every block.
  const blocks = new Int32Array(blockCount * 2);
  const patterns: number[] = [];
  const tokens: number[] = [];
  // The last pattern of each hash, per quantization table.
  const known = tables.map(() => new Map<number, number>());
  const frequencies = new Uint32Array(1024);
  const predictors = [0, 0, 0];
  for (let top = 0, length = 0; top < height; top += 8) {
    fillSamples(pixels, width, height, top, rowLength, samples);
    for (let left = 0; left < rowLength; left += 8) {
      // Components are interleaved block by block, because none of them is subsampled.
      for (let component = 0; component < samples.length; component++) {
        const table = component && 1;
        const hash = hashBlock(words[component]!, left, rowLength);
        let pattern = known[table]!.get(hash) ?? -1;
        if (pattern < 0 || blockDiffers(words[component]!, left, rowLength, patterns, pattern)) {
          known[table]!.set(hash, (pattern = patterns.length));
          addPattern(samples[component]!, rowLength, left, tables[table]!, table, patterns, tokens);
        }
        patterns[pattern + 19]!++;
        const dc = patterns[pattern + 16]!;
        const token = createToken(table * 2, 0, dc - predictors[component]!);
        predictors[component] = dc;
        frequencies[token >>> 16]!++;
        blocks[length++] = token;
        blocks[length++] = pattern;
      }
    }
  }
  // The tokens of a pattern count once for every block that uses it.
  for (let pattern = 0; pattern < patterns.length; pattern += 20) {
    const end = patterns[pattern + 18]!;
    for (let token = patterns[pattern + 17]!; token < end; token++) {
      frequencies[tokens[token]! >>> 16]! += patterns[pattern + 19]!;
    }
  }
  return [blocks, patterns, tokens, frequencies];
}

/** Hashes the samples of the block at `left`. */
function hashBlock(words: Int32Array, left: number, rowLength: number): number {
  let hash = 0;
  for (let offset = left >> 2; offset < rowLength * 2; offset += rowLength >> 2) {
    hash = Math.imul(Math.imul(hash ^ words[offset]!, 0x9e3779b1) ^ words[offset + 1]!, 0x85ebca6b);
  }
  return hash;
}

/** Whether the samples of the block at `left` differ from those of the pattern at `pattern`. */
function blockDiffers(
  words: Int32Array,
  left: number,
  rowLength: number,
  patterns: readonly number[],
  pattern: number,
): boolean {
  for (let offset = left >> 2; offset < rowLength * 2; offset += rowLength >> 2) {
    if (patterns[pattern++] !== words[offset] || patterns[pattern++] !== words[offset + 1]) {
      return true;
    }
  }
  return false;
}

/**
 * Converts the 8 pixel rows starting at `top` to the component samples. Rows and columns beyond
 * the image repeat the last pixel, which keeps the partial blocks smooth.
 */
function fillSamples(
  pixels: Uint32Array,
  width: number,
  height: number,
  top: number,
  rowLength: number,
  samples: readonly Uint8Array[],
): void {
  for (let row = 0, target = 0; row < 8; row++, target += rowLength) {
    const source = Math.min(top + row, height - 1) * width;
    // Pixels repeat in runs, so each run is converted once.
    for (let column = 0; column < width;) {
      const pixel = pixels[source + column]!;
      let end = column + 1;
      while (end < width && pixels[source + end] === pixel) end++;
      // The last run extends to whole blocks.
      if (end === width) end = rowLength;
      for (let component = 0, factor = 0; component < samples.length; component++, factor += 4) {
        const value =
          (CONVERSION[factor]! * (pixel >>> 16) +
            CONVERSION[factor + 1]! * ((pixel >>> 8) & 0xff) +
            CONVERSION[factor + 2]! * (pixel & 0xff) +
            CONVERSION[factor + 3]!) >>
          16;
        for (let index = target + column; index < target + end; index++) {
          samples[component]![index] = value;
        }
      }
      column = end;
    }
  }
}

/**
 * Transforms and quantizes the block at `left` into a new pattern, and adds the tokens of its AC
 * values.
 */
function addPattern(
  samples: Uint8Array,
  rowLength: number,
  left: number,
  quantization: Uint8Array,
  table: number,
  patterns: number[],
  tokens: number[],
): void {
  const words = new Int32Array(samples.buffer);
  const block = new Int32Array(64);
  for (let row = 0; row < 8; row++) {
    patterns.push(
      words[(row * rowLength + left) >> 2]!,
      words[((row * rowLength + left) >> 2) + 1]!,
    );
    // Center the samples around zero.
    for (let column = 0; column < 8; column++) {
      block[row * 8 + column] = samples[row * rowLength + left + column]! - 128;
    }
  }
  for (let row = 0; row < 64; row += 8) transformLine(block, row, 1, 11);
  for (let column = 0; column < 8; column++) transformLine(block, column, 8, 15);
  patterns.push(quantize(block[0]!, quantization[0]!), tokens.length);
  const acTable = table * 2 + 1;
  let zeros = 0;
  for (let index = 1; index < 64; index++) {
    const value = quantize(block[ZIGZAG[index]!]!, quantization[ZIGZAG[index]!]!);
    if (value === 0) {
      zeros++;
      continue;
    }
    // A run of 16 zeros has its own symbol.
    for (; zeros > 15; zeros -= 16) tokens.push(createToken(acTable, 0xf0, 0));
    tokens.push(createToken(acTable, zeros << 4, value));
    zeros = 0;
  }
  // End of block.
  if (zeros > 0) tokens.push(createToken(acTable, 0, 0));
  // The end token and the block count, which the caller counts.
  patterns.push(tokens.length, 0);
}

/**
 * Builds the optimal Huffman table for the counted frequencies of 256 symbols with at most 16 bits
 * per code, ITU T.81 Annex K.2, and returns it as it is stored: the number of codes of each length
 * from 1 to 16, then the symbols in code order. This follows libjpeg's `jpeg_gen_optimal_table`,
 * including its tie-breaking, so the tables match libjpeg's optimized output.
 */
export function optimalHuffmanTable(counted: ArrayLike<number>): number[] {
  const frequencies = new Float64Array(257);
  frequencies.set(counted);
  const codeSizes = new Int32Array(257);
  const others = new Int32Array(257).fill(-1);
  // The placeholder symbol 256 takes the last code of the longest length, so no real code is all
  // ones.
  frequencies[256] = 1;

  for (;;) {
    // Merge the two least frequent subtrees. Ties pick the larger symbol.
    let first = -1;
    let second = -1;
    for (let symbol = 0; symbol <= 256; symbol++) {
      const frequency = frequencies[symbol]!;
      if (!frequency) continue;
      if (first < 0 || frequency <= frequencies[first]!) {
        second = first;
        first = symbol;
      } else if (second < 0 || frequency <= frequencies[second]!) {
        second = symbol;
      }
    }
    if (second < 0) break;

    frequencies[first]! += frequencies[second]!;
    frequencies[second] = 0;
    // The second chain joins the first, and every symbol in both subtrees gets one bit longer.
    let end = first;
    while (others[end]! >= 0) end = others[end]!;
    others[end] = second;
    for (let symbol = first; symbol >= 0; symbol = others[symbol]!) codeSizes[symbol]!++;
  }

  // libjpeg stops at 32 bits, which needs billions of symbols. Any depth is handled here.
  const maxLength = Math.max(...codeSizes);
  // Index 0 is unused, and the table needs a count for every length from 1 to 16.
  const counts = Array.from({length: Math.max(maxLength, 16) + 1}, () => 0);
  for (const size of codeSizes) if (size > 0) counts[size]!++;
  // Shorten codes above 16 bits: two symbols of the longest length move up, using a shorter code
  // as their prefix.
  let length = maxLength;
  for (; length > 16; length--) {
    while (counts[length]! > 0) {
      let prefix = length - 2;
      while (counts[prefix] === 0) prefix--;
      counts[length]! -= 2;
      counts[length - 1]!++;
      counts[prefix + 1]! += 2;
      counts[prefix]!--;
    }
  }
  // Remove the placeholder from the longest length in use.
  while (counts[length] === 0) length--;
  counts[length]!--;

  const table = counts.slice(1, 17);
  for (let size = 1; size <= maxLength; size++) {
    for (let symbol = 0; symbol < 256; symbol++) {
      if (codeSizes[symbol] === size) table.push(symbol);
    }
  }
  return table;
}

/**
 * Codes a value after a run of zeros: the symbol is the run and the bit length of the value, and
 * its bits follow (one's complement if negative).
 */
function createToken(table: number, run: number, value: number): number {
  const magnitude = value < 0 ? -value : value;
  const size = magnitude && 32 - Math.clz32(magnitude);
  return (
    (table << 24) | ((run | size) << 16) | ((value < 0 ? value - 1 : value) & ((1 << size) - 1))
  );
}

/**
 * One line of libjpeg's accurate integer forward DCT (`jpeg_fdct_islow`) with its fixed-point
 * constants, scaled by 2^13. The output is scaled up by 8, which the quantization step divides out.
 */
function transformLine(block: Int32Array, start: number, step: number, shift: number): void {
  const i0 = start;
  const i1 = start + step;
  const i2 = start + step * 2;
  const i3 = start + step * 3;
  const i4 = start + step * 4;
  const i5 = start + step * 5;
  const i6 = start + step * 6;
  const i7 = start + step * 7;
  const tmp0 = block[i0]! + block[i7]!;
  let tmp7 = block[i0]! - block[i7]!;
  const tmp1 = block[i1]! + block[i6]!;
  let tmp6 = block[i1]! - block[i6]!;
  const tmp2 = block[i2]! + block[i5]!;
  let tmp5 = block[i2]! - block[i5]!;
  const tmp3 = block[i3]! + block[i4]!;
  let tmp4 = block[i3]! - block[i4]!;

  // Even part. Rows scale the DC and middle terms up by 2 bits, and columns back down.
  const tmp10 = tmp0 + tmp3;
  const tmp13 = tmp0 - tmp3;
  const tmp11 = tmp1 + tmp2;
  const tmp12 = tmp1 - tmp2;
  block[i0] = shift < 15 ? (tmp10 + tmp11) << 2 : descale(tmp10 + tmp11, 2);
  block[i4] = shift < 15 ? (tmp10 - tmp11) << 2 : descale(tmp10 - tmp11, 2);
  const even = (tmp12 + tmp13) * 4433; // FIX_0_541196100
  block[i2] = descale(even + tmp13 * 6270, shift); // FIX_0_765366865
  block[i6] = descale(even - tmp12 * 15_137, shift); // FIX_1_847759065

  // Odd part.
  let z1 = tmp4 + tmp7;
  let z2 = tmp5 + tmp6;
  let z3 = tmp4 + tmp6;
  let z4 = tmp5 + tmp7;
  const z5 = (z3 + z4) * 9633; // FIX_1_175875602
  tmp4 *= 2446; // FIX_0_298631336
  tmp5 *= 16_819; // FIX_2_053119869
  tmp6 *= 25_172; // FIX_3_072711026
  tmp7 *= 12_299; // FIX_1_501321110
  z1 *= -7373; // FIX_0_899976223
  z2 *= -20_995; // FIX_2_562915447
  z3 = z3 * -16_069 + z5; // FIX_1_961570560
  z4 = z4 * -3196 + z5; // FIX_0_390180644
  block[i7] = descale(tmp4 + z1 + z3, shift);
  block[i5] = descale(tmp5 + z2 + z4, shift);
  block[i3] = descale(tmp6 + z2 + z3, shift);
  block[i1] = descale(tmp7 + z1 + z4, shift);
}

/** Divides by 2^shift, rounding half up. */
function descale(value: number, shift: number): number {
  return (value + (1 << (shift - 1))) >> shift;
}

/** Divides a DCT output, which is scaled by 8, by its quantizer and rounds to nearest. */
function quantize(value: number, quantizer: number): number {
  const quantized = (((value < 0 ? -value : value) + quantizer * 4) / (quantizer * 8)) | 0;
  return value < 0 ? -quantized : quantized;
}
