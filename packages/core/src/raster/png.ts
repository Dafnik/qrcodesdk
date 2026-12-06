import {type RGBAImage, pixelWords} from './types';

/** Compresses filtered PNG rows into a zlib stream. */
export type Deflate = (data: Uint8Array) => Uint8Array;
/** Decompresses a zlib stream, throwing when it would exceed `maxOutputLength` bytes. */
export type Inflate = (data: Uint8Array, maxOutputLength: number) => Uint8Array;

/** Decoded RGBA pixels, which callers may modify. */
export type DecodedImage = {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
};

export const MAX_PNG_PIXELS = 16_777_216;

// Cap parser work and retained IDAT views independently of input bytes and decoded pixels.
const MAX_PNG_CHUNKS = 4_096;
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// Samples per pixel and allowed bit depths of each color type: grayscale, RGB, palette indices,
// grayscale with alpha, and RGBA.
const COLOR_TYPES: Readonly<
  Partial<Record<number, {readonly channels: number; readonly depths: readonly number[]}>>
> = {
  0: {channels: 1, depths: [1, 2, 4, 8, 16]},
  2: {channels: 3, depths: [8, 16]},
  3: {channels: 1, depths: [1, 2, 4, 8]},
  4: {channels: 2, depths: [8, 16]},
  6: {channels: 4, depths: [8, 16]},
};
// Adam7 passes as [x start, y start, x step, y step].
const PASSES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];
let crcTable: Int32Array | undefined;

// Filter results of one pixel, which depend only on the pixel and its left, upper, and upper-left
// neighbors. QR codes have few colors, so few such pixel combinations repeat across the image.
const CACHE_BITS = 10;
// Each 16-word entry holds the pixel and neighbor words, the sums of absolute differences for None,
// Sub, Up, Average, and Paeth, then the Sub, Up, Average, and Paeth bytes as words. Zeros are a
// valid entry.
const ENTRY_SIZE = 16;
const ENTRY_KEY = 0;
const ENTRY_SUMS = 4;
const ENTRY_FILTERED = 9;
const NONE = 0;
const SUB = 1;
const UP = 2;
const AVERAGE = 3;
const PAETH = 4;
const cache = new Int32Array(ENTRY_SIZE << CACHE_BITS);
// Scratch space for computing one entry, as words and as their bytes.
const scratchWords = new Int32Array(8);
const scratchBytes = new Uint8Array(scratchWords.buffer);

/** Encodes 8-bit RGBA pixels with adaptive per-row filtering. */
export function encodePNG(image: RGBAImage, deflate: Deflate): Uint8Array {
  const {width, height, data} = image;
  const byteWidth = width * 4;
  const [, words] = pixelWords(image);
  // The row above the first row reads as zeros.
  const zeros = new Int32Array(width);
  // The row filtered with Sub, Up, Average, and Paeth.
  const rows = new Int32Array(width * 4);
  const rowBytes = new Uint8Array(rows.buffer);
  const filtered = new Uint8Array((byteWidth + 1) * height);
  for (let y = 0, position = 0; y < height; y++, position += byteWidth) {
    const row = y * (byteWidth + 1);
    // Module rows repeat for the module size. The Up filter turns a repeated row into zeros,
    // which `filtered` already holds.
    if (y > 0 && repeatsPreviousRow(data, position, byteWidth)) {
      filtered[row] = UP;
      continue;
    }
    const filter = filterRow(
      words,
      y * width,
      y > 0 ? words : zeros,
      y > 0 ? (y - 1) * width : 0,
      width,
      rows,
    );
    filtered[row] = filter;
    if (filter === NONE) filtered.set(data.subarray(position, position + byteWidth), row + 1);
    else filtered.set(rowBytes.subarray((filter - 1) * byteWidth, filter * byteWidth), row + 1);
  }
  // 8-bit RGBA, no interlacing.
  const header = new Uint8Array(13);
  writeUint32(header, 0, width);
  writeUint32(header, 4, height);
  header.set([8, 6], 8);
  const compressed = deflate(filtered);
  // The signature plus three chunks, each with 12 bytes of length, type, and checksum.
  const output = new Uint8Array(SIGNATURE.length + 3 * 12 + 13 + compressed.length);
  output.set(SIGNATURE);
  let offset = SIGNATURE.length;
  for (const [type, chunk] of [
    ['IHDR', header],
    ['IDAT', compressed],
    ['IEND', new Uint8Array(0)],
  ] as const) {
    offset = writeChunk(output, offset, type, chunk);
  }
  return output;
}

/** The header fields and ancillary data that decoding needs, with the joined IDAT data. */
type PNGChunks = {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly colorType: number;
  readonly interlaced: boolean;
  readonly palette: Uint8Array | undefined;
  readonly transparency: Uint8Array | undefined;
  readonly compressed: Uint8Array;
};

/** Decodes any standard PNG into 8-bit RGBA pixels. */
export function decodePNG(source: Uint8Array, inflate: Inflate): DecodedImage {
  const png = readChunks(source);
  const {width, height, depth, colorType, interlaced} = png;
  const bitsPerPixel = COLOR_TYPES[colorType]!.channels * depth;
  const filterWidth = Math.max(1, bitsPerPixel >> 3);
  const passes = interlaced ? PASSES : ([[0, 0, 1, 1]] as const);
  const passSize = (size: number, start: number, step: number) =>
    size > start ? Math.ceil((size - start) / step) : 0;
  let expectedLength = 0;
  for (const [startX, startY, stepX, stepY] of passes) {
    const passWidth = passSize(width, startX, stepX);
    if (passWidth > 0) {
      expectedLength +=
        passSize(height, startY, stepY) * (((passWidth * bitsPerPixel + 7) >> 3) + 1);
    }
  }
  const raw = inflate(png.compressed, expectedLength || 1);
  if (raw.length !== expectedLength) throw new Error('Invalid PNG data length');

  const pixels = new Uint8Array(width * height * 4);
  const convertRow = createRowConverter(png, pixels);
  let position = 0;
  for (const [startX, startY, stepX, stepY] of passes) {
    const passWidth = passSize(width, startX, stepX);
    const passHeight = passWidth > 0 ? passSize(height, startY, stepY) : 0;
    const byteWidth = (passWidth * bitsPerPixel + 7) >> 3;
    let previous: Uint8Array | undefined;
    for (let y = 0; y < passHeight; y++) {
      const row = reconstructRow(raw, position, byteWidth, filterWidth, previous);
      convertRow(row, passWidth, ((startY + y * stepY) * width + startX) * 4, stepX * 4);
      previous = row;
      position += byteWidth + 1;
    }
  }
  return {width, height, data: pixels};
}

/** Reads and validates the chunks up to IEND, keeping only what decoding needs. */
function readChunks(source: Uint8Array): PNGChunks {
  if (!hasSignature(source)) throw new Error('Invalid PNG signature');
  let header: Uint8Array | undefined;
  let palette: Uint8Array | undefined;
  let transparency: Uint8Array | undefined;
  const compressed: Uint8Array[] = [];
  for (let offset = 8, type = '', count = 0; type !== 'IEND'; count++) {
    if (count === MAX_PNG_CHUNKS) throw new Error('PNG has too many chunks');
    const end = offset + 8 + readUint32(source, offset);
    type = String.fromCharCode(...readBytes(source, offset + 4, offset + 8));
    const data = source.subarray(offset + 8, end);
    if (crc32(source.subarray(offset + 4, end)) !== readUint32(source, end)) {
      throw new Error(`Invalid ${type} checksum`);
    }
    offset = end + 4;
    if (type === 'IHDR') {
      if (header || data.length !== 13) throw new Error('Invalid PNG IHDR');
      validateHeader((header = data));
    } else if (!header) {
      throw new Error('Expected IHDR');
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      transparency = data;
    } else if (type === 'IDAT') {
      if (data.length > 0) compressed.push(data);
    } else if (!(type.charCodeAt(0) & 0x20) && type !== 'IEND') {
      throw new Error(`Unsupported critical chunk ${type}`);
    }
  }
  // The loop only ends at IEND, which must follow IHDR.
  const colorType = header![9]!;
  if (colorType === 3 && !palette) throw new Error('Missing PNG palette');
  return {
    width: readUint32(header!, 0),
    height: readUint32(header!, 4),
    depth: header![8]!,
    colorType,
    interlaced: header![12] === 1,
    palette,
    transparency,
    compressed: concat(compressed),
  };
}

function validateHeader(header: Uint8Array): void {
  const width = readUint32(header, 0);
  const height = readUint32(header, 4);
  if (width === 0 || height === 0 || width * height > MAX_PNG_PIXELS) {
    throw new Error('Invalid PNG dimensions');
  }
  if (
    !COLOR_TYPES[header[9]!]?.depths.includes(header[8]!) ||
    header[10] !== 0 ||
    header[11] !== 0 ||
    header[12]! > 1
  ) {
    throw new Error('Unsupported PNG header');
  }
}

/** Reconstructs the filtered row at `position` in place and returns it without its filter type. */
function reconstructRow(
  raw: Uint8Array,
  position: number,
  byteWidth: number,
  filterWidth: number,
  previous: Uint8Array | undefined,
): Uint8Array {
  const filter = raw[position]!;
  if (filter > PAETH) throw new Error('Invalid PNG filter');
  const row = raw.subarray(position + 1, position + 1 + byteWidth);
  for (let x = 0; x < byteWidth; x++) {
    const left = x >= filterWidth ? row[x - filterWidth]! : 0;
    const up = previous ? previous[x]! : 0;
    const upLeft = previous && x >= filterWidth ? previous[x - filterWidth]! : 0;
    row[x] = row[x]! + predict(filter, left, up, upLeft);
  }
  return row;
}

/**
 * Returns a function that converts `count` pixels of an unfiltered row to 8-bit RGBA, writing them
 * to `pixels` from byte `target` on, every `step` bytes.
 */
function createRowConverter(
  {depth, colorType, palette, transparency}: PNGChunks,
  pixels: Uint8Array,
): (row: Uint8Array, count: number, target: number, step: number) => void {
  const channels = COLOR_TYPES[colorType]!.channels;
  const maximum = 2 ** depth - 1;
  const sample = (row: Uint8Array, index: number): number =>
    depth === 16
      ? readUint16(row, index * 2)
      : depth === 8
        ? row[index]!
        : (row[(index * depth) >> 3]! >> (8 - depth - ((index * depth) & 7))) & maximum;
  const scale = (value: number) =>
    depth === 8 ? value : Math.floor((value * 255) / maximum + 0.5);

  return (row, count, target, step) => {
    for (let x = 0; x < count; x++, target += step) {
      let red: number;
      let green: number;
      let blue: number;
      let alpha: number;
      if (colorType === 3) {
        const index = sample(row, x);
        if (index * 3 + 3 > palette!.length) throw new Error('Invalid PNG palette index');
        red = palette![index * 3]!;
        green = palette![index * 3 + 1]!;
        blue = palette![index * 3 + 2]!;
        alpha = transparency?.[index] ?? 255;
      } else {
        const color = colorType & 2;
        red = sample(row, x * channels);
        green = color ? sample(row, x * channels + 1) : red;
        blue = color ? sample(row, x * channels + 2) : red;
        alpha = colorType & 4 ? sample(row, x * channels + (color ? 3 : 1)) : maximum;
        if (
          transparency &&
          red === readUint16(transparency, 0) &&
          (!color ||
            (green === readUint16(transparency, 2) && blue === readUint16(transparency, 4)))
        ) {
          red = green = blue = alpha = 0;
        }
        red = scale(red);
        green = scale(green);
        blue = scale(blue);
        alpha = scale(alpha);
      }
      pixels[target] = red;
      pixels[target + 1] = green;
      pixels[target + 2] = blue;
      pixels[target + 3] = alpha;
    }
  };
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  let length = 0;
  for (const part of parts) length += part.length;
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/** Reads the dimensions from a PNG header, or returns `undefined` when there is none. */
export function readPNGDimensions(
  source: Uint8Array,
): {readonly width: number; readonly height: number} | undefined {
  if (
    source.length < 24 ||
    !hasSignature(source) ||
    readUint32(source, 8) !== 13 ||
    String.fromCharCode(...source.subarray(12, 16)) !== 'IHDR'
  ) {
    return undefined;
  }
  return {width: readUint32(source, 16), height: readUint32(source, 20)};
}

function hasSignature(source: Uint8Array): boolean {
  return source.length >= 8 && SIGNATURE.every((value, index) => source[index] === value);
}

function repeatsPreviousRow(data: ArrayLike<number>, position: number, byteWidth: number): boolean {
  for (let x = 0; x < byteWidth; x++) {
    if (data[position + x] !== data[position + x - byteWidth]) return false;
  }
  return true;
}

/**
 * Filters one row with every filter except None into `rows` and returns the filter with the
 * smallest sum of absolute signed differences, preferring the lower filter type on ties.
 */
function filterRow(
  words: Int32Array,
  start: number,
  previous: Int32Array,
  above: number,
  width: number,
  rows: Int32Array,
): number {
  let none = 0;
  let sub = 0;
  let up = 0;
  let average = 0;
  let paeth = 0;
  let left = 0;
  let upLeft = 0;
  for (let pixel = 0; pixel < width;) {
    const value = words[start + pixel]!;
    const upper = previous[above + pixel]!;
    let end = pixel + 1;
    while (end < width && words[start + end] === value && previous[above + end] === upper) end++;
    // In a run of equal pixels below equal pixels, only the first pixel has other neighbors.
    let entry = cacheEntry(value, left, upper, upLeft);
    none += cache[entry + ENTRY_SUMS + NONE]!;
    sub += cache[entry + ENTRY_SUMS + SUB]!;
    up += cache[entry + ENTRY_SUMS + UP]!;
    average += cache[entry + ENTRY_SUMS + AVERAGE]!;
    paeth += cache[entry + ENTRY_SUMS + PAETH]!;
    rows[pixel] = cache[entry + ENTRY_FILTERED + SUB - 1]!;
    rows[width + pixel] = cache[entry + ENTRY_FILTERED + UP - 1]!;
    rows[width * 2 + pixel] = cache[entry + ENTRY_FILTERED + AVERAGE - 1]!;
    rows[width * 3 + pixel] = cache[entry + ENTRY_FILTERED + PAETH - 1]!;
    pixel++;
    const count = end - pixel;
    let filteredSub = 0;
    let filteredUp = 0;
    let filteredAverage = 0;
    let filteredPaeth = 0;
    if (count > 0 && value === upper) {
      // Every filter except None turns the pixel into zeros.
      none +=
        ((value & 255) + ((value >> 8) & 255) + ((value >> 16) & 255) + (value >>> 24)) * count;
    } else if (count > 0) {
      entry = cacheEntry(value, value, upper, upper);
      none += cache[entry + ENTRY_SUMS + NONE]! * count;
      sub += cache[entry + ENTRY_SUMS + SUB]! * count;
      up += cache[entry + ENTRY_SUMS + UP]! * count;
      average += cache[entry + ENTRY_SUMS + AVERAGE]! * count;
      paeth += cache[entry + ENTRY_SUMS + PAETH]! * count;
      filteredSub = cache[entry + ENTRY_FILTERED + SUB - 1]!;
      filteredUp = cache[entry + ENTRY_FILTERED + UP - 1]!;
      filteredAverage = cache[entry + ENTRY_FILTERED + AVERAGE - 1]!;
      filteredPaeth = cache[entry + ENTRY_FILTERED + PAETH - 1]!;
    }
    for (; pixel < end; pixel++) {
      rows[pixel] = filteredSub;
      rows[width + pixel] = filteredUp;
      rows[width * 2 + pixel] = filteredAverage;
      rows[width * 3 + pixel] = filteredPaeth;
    }
    left = value;
    upLeft = upper;
  }
  let filter = NONE;
  let minimum = none;
  if (sub < minimum) {
    filter = SUB;
    minimum = sub;
  }
  if (up < minimum) {
    filter = UP;
    minimum = up;
  }
  if (average < minimum) {
    filter = AVERAGE;
    minimum = average;
  }
  return paeth < minimum ? PAETH : filter;
}

/** Returns the cache offset of a pixel's filter results, computing them on a miss. */
function cacheEntry(value: number, left: number, up: number, upLeft: number): number {
  let hash =
    Math.imul(value, -1640531535) ^
    Math.imul(left, -2048144777) ^
    Math.imul(up, -1028477379) ^
    Math.imul(upLeft, 668265263);
  hash = Math.imul(hash ^ (hash >>> 15), 739982445);
  const entry = (hash >>> (32 - CACHE_BITS)) * ENTRY_SIZE;
  if (
    value === cache[entry + ENTRY_KEY] &&
    left === cache[entry + ENTRY_KEY + 1] &&
    up === cache[entry + ENTRY_KEY + 2] &&
    upLeft === cache[entry + ENTRY_KEY + 3]
  ) {
    return entry;
  }
  return computeEntry(entry, value, left, up, upLeft);
}

function computeEntry(
  entry: number,
  value: number,
  left: number,
  up: number,
  upLeft: number,
): number {
  scratchWords[0] = value;
  scratchWords[1] = left;
  scratchWords[2] = up;
  scratchWords[3] = upLeft;
  let none = 0;
  let sub = 0;
  let upSum = 0;
  let average = 0;
  let paeth = 0;
  // The filtered bytes go to words 4 to 7, in filter order.
  for (let channel = 0; channel < 4; channel++) {
    const x = scratchBytes[channel]!;
    const a = scratchBytes[4 + channel]!;
    const b = scratchBytes[8 + channel]!;
    const c = scratchBytes[12 + channel]!;
    const prediction = paethPredictor(a, b, c);
    none += x;
    sub += Math.abs(x - a);
    upSum += Math.abs(x - b);
    average += Math.abs(x - ((a + b) >> 1));
    paeth += Math.abs(x - prediction);
    scratchBytes[16 + channel] = x - a;
    scratchBytes[20 + channel] = x - b;
    scratchBytes[24 + channel] = x - ((a + b) >> 1);
    scratchBytes[28 + channel] = x - prediction;
  }
  cache[entry + ENTRY_SUMS + NONE] = none;
  cache[entry + ENTRY_SUMS + SUB] = sub;
  cache[entry + ENTRY_SUMS + UP] = upSum;
  cache[entry + ENTRY_SUMS + AVERAGE] = average;
  cache[entry + ENTRY_SUMS + PAETH] = paeth;
  cache.set(scratchWords.subarray(4), entry + ENTRY_FILTERED);
  cache.set(scratchWords.subarray(0, 4), entry + ENTRY_KEY);
  return entry;
}

function paethPredictor(left: number, up: number, upLeft: number): number {
  const leftDistance = up > upLeft ? up - upLeft : upLeft - up;
  const upDistance = left > upLeft ? left - upLeft : upLeft - left;
  const estimate = left + up - upLeft - upLeft;
  const upLeftDistance = estimate < 0 ? -estimate : estimate;
  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) return left;
  return upDistance <= upLeftDistance ? up : upLeft;
}

function predict(type: number, left: number, up: number, upLeft: number): number {
  if (type === 1) return left;
  if (type === 2) return up;
  if (type === 3) return (left + up) >> 1;
  return type === 4 ? paethPredictor(left, up, upLeft) : 0;
}

/**
 * Writes a chunk at `offset`: its length, type, data, and the checksum of its type and data.
 * Returns the offset after it.
 */
function writeChunk(output: Uint8Array, offset: number, type: string, data: Uint8Array): number {
  const typeBytes = Uint8Array.from(type, (character) => character.charCodeAt(0));
  writeUint32(output, offset, data.length);
  output.set(typeBytes, offset + 4);
  output.set(data, offset + 8);
  writeUint32(output, offset + 8 + data.length, crc32(data, crc32(typeBytes)));
  return offset + 12 + data.length;
}

/** Writes a big-endian 32-bit integer. */
function writeUint32(output: Uint8Array, offset: number, value: number): void {
  output.set([value >>> 24, value >>> 16, value >>> 8, value], offset);
}

/** Reads bytes, throwing when the range ends past the source. */
function readBytes(source: Uint8Array, start: number, end: number): Uint8Array {
  if (end > source.length) throw new RangeError('PNG data ends unexpectedly');
  return source.subarray(start, end);
}

function readUint16(source: Uint8Array, offset: number): number {
  const [high, low] = readBytes(source, offset, offset + 2);
  return (high! << 8) | low!;
}

function readUint32(source: Uint8Array, offset: number): number {
  const [first, second, third, fourth] = readBytes(source, offset, offset + 4);
  return ((first! << 24) | (second! << 16) | (third! << 8) | fourth!) >>> 0;
}

/** Returns the CRC-32 of `data`, continuing from the checksum of the bytes before it. */
function crc32(data: Uint8Array, previous = 0): number {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let index = 0; index < 256; index++) {
      let value = index;
      for (let bit = 0; bit < 8; bit++)
        value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      crcTable[index] = value;
    }
  }
  let crc = previous ^ -1;
  for (let index = 0; index < data.length; index++) {
    crc = crcTable[(crc ^ data[index]!) & 255]! ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}
