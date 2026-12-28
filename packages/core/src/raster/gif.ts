import {throwInvalid} from '../options';
import {BitWriter} from './bit-writer';
import {assertRasterDimensions} from './dimensions';
import type {RGBAImage} from './types';

export type GIFEncodeOptions = {
  /** Pixels with an alpha value below the threshold become transparent. Defaults to 128. */
  readonly transparencyThreshold?: number;
};

type ColorCount = [color: number, count: number];

// The most frequent colors keep their exact values, in addition to the background and module colors.
const EXACT_COLORS = 16;
const MAX_CODE = 4096;
// The shifts of the red, green, and blue channels of a color.
const CHANNEL_SHIFTS = [16, 8, 0];

/** The GIF options of the GIF renderers and components. */
export type QRCodeGIFOutputOptions = {
  /** Pixels with an alpha value below `threshold` become transparent. Defaults to 128. */
  readonly transparency?: {readonly threshold?: number};
};

/** Validates the GIF options of a renderer once and returns its encoder. */
export function createGIFEncoder(
  options?: QRCodeGIFOutputOptions,
): (image: RGBAImage) => Uint8Array {
  const transparencyThreshold = resolveGIFTransparencyThreshold(options?.transparency?.threshold);
  return (image) => encodeGIF(image, {transparencyThreshold});
}

/**
 * Encodes RGBA pixels as a single-frame GIF89a image. Images with more than 256 colors are reduced
 * with median cut. Transparency is binary, so partially transparent pixels become opaque or
 * transparent at the alpha threshold.
 */
export function encodeGIF(
  {width, height, data, styleColors = new Uint8Array(0)}: RGBAImage,
  options?: GIFEncodeOptions,
): Uint8Array {
  assertRasterDimensions('GIF', width, height, 65_535);
  const threshold = resolveGIFTransparencyThreshold(options?.transparencyThreshold);
  const pixelCount = width * height;

  const counts = new Map<number, number>();
  let transparent = false;
  // Pixels repeat in long runs, so counts are added per run.
  let runColor = -1;
  let runLength = 0;
  for (let offset = 0; offset < pixelCount * 4; offset += 4) {
    if (data[offset + 3]! < threshold) {
      transparent = true;
      continue;
    }
    const color = (data[offset]! << 16) | (data[offset + 1]! << 8) | data[offset + 2]!;
    if (color === runColor) {
      runLength++;
      continue;
    }
    if (runLength > 0) counts.set(runColor, (counts.get(runColor) ?? 0) + runLength);
    runColor = color;
    runLength = 1;
  }
  if (runLength > 0) counts.set(runColor, (counts.get(runColor) ?? 0) + runLength);

  // The transparent pixels take one of the 256 colors.
  const colorLimit = transparent ? 255 : 256;
  const palette =
    counts.size <= colorLimit ? [...counts.keys()] : quantize(counts, colorLimit, styleColors);
  const indexOf = new Map(palette.map((color, index) => [color, index]));
  const transparentIndex = palette.length;
  const tableBits = Math.max(1, Math.ceil(Math.log2(palette.length + (transparent ? 1 : 0))));

  const indices = new Uint8Array(pixelCount);
  // Runs alternate between few colors, so the indices of the last two are kept.
  let previousColor = -1;
  let previousIndex = 0;
  let otherColor = -1;
  let otherIndex = 0;
  for (let index = 0, offset = 0; index < pixelCount; index++, offset += 4) {
    if (data[offset + 3]! < threshold) {
      indices[index] = transparentIndex;
      continue;
    }
    const color = (data[offset]! << 16) | (data[offset + 1]! << 8) | data[offset + 2]!;
    if (color !== previousColor) {
      let paletteIndex = color === otherColor ? otherIndex : indexOf.get(color);
      if (paletteIndex === undefined) {
        paletteIndex = nearestColor(palette, color);
        indexOf.set(color, paletteIndex);
      }
      otherColor = previousColor;
      otherIndex = previousIndex;
      previousColor = color;
      previousIndex = paletteIndex;
    }
    indices[index] = previousIndex;
  }

  // The bytes as numbers, which `Uint8Array` reduces to their low byte.
  const size = [width, width >> 8, height, height >> 8];
  // The signature, then the screen size with a global color table of 8-bit colors.
  const output = [...'GIF89a'].map((character) => character.charCodeAt(0));
  output.push(...size, 0xf0 | (tableBits - 1), 0, 0);
  for (let index = 0; index < 1 << tableBits; index++) {
    const color = palette[index] ?? 0;
    output.push(color >> 16, color >> 8, color);
  }
  if (transparent) {
    // Graphic control extension with a transparent color index.
    output.push(0x21, 0xf9, 0x04, 0x01, 0, 0, transparentIndex, 0);
  }
  // The image descriptor covers the whole screen.
  const minimumCodeSize = Math.max(2, tableBits);
  output.push(0x2c, 0, 0, 0, 0, ...size, 0, minimumCodeSize);
  const writer = new BitWriter(output);
  writeLZW(writer, indices, minimumCodeSize);
  writer.push(0x3b);
  return writer.finish();
}

/** Validates the alpha value below which GIF pixels become transparent. */
export function resolveGIFTransparencyThreshold(value: number | undefined): number {
  const threshold = value ?? 128;
  if (!Number.isSafeInteger(threshold) || threshold < 0 || threshold > 256) {
    throwInvalid('transparency.threshold', 'an integer from 0 to 256', threshold);
  }
  return threshold;
}

/** The colors of a box, and the shift and range of its widest channel. */
type Box = readonly [colors: ColorCount[], shift: number, range: number];

/**
 * Reduces more than `limit` colors to `limit`: the most frequent colors and the style colors keep
 * their values, and the others are split into boxes with median cut, which are replaced by their
 * weighted average colors.
 */
function quantize(counts: Map<number, number>, limit: number, styleColors: Uint8Array): number[] {
  const kept = new Set<number>();
  for (let index = 0; index < styleColors.length; index += 4) {
    kept.add(
      (styleColors[index]! << 16) | (styleColors[index + 1]! << 8) | styleColors[index + 2]!,
    );
  }
  const exact: number[] = [];
  const others: ColorCount[] = [];
  const sorted = [...counts].sort((left, right) => right[1] - left[1]);
  sorted.forEach((entry, index) => {
    if (index < EXACT_COLORS || kept.has(entry[0])) exact.push(entry[0]);
    else others.push(entry);
  });
  const boxes = [describeBox(others)];
  while (boxes.length < limit - exact.length) {
    let selected = -1;
    for (let index = 0; index < boxes.length; index++) {
      if (boxes[index]![2] > (boxes[selected]?.[2] ?? 0)) selected = index;
    }
    if (selected < 0) break;
    const [boxColors, shift] = boxes[selected]!;
    boxColors.sort((left, right) => ((left[0] >>> shift) & 0xff) - ((right[0] >>> shift) & 0xff));
    const total = boxColors.reduce((sum, [, count]) => sum + count, 0);
    let split = 0;
    for (let sum = 0; split < boxColors.length - 1 && sum + boxColors[split]![1] <= total / 2;) {
      sum += boxColors[split++]![1];
    }
    split = Math.min(Math.max(split, 1), boxColors.length - 1);
    boxes.splice(
      selected,
      1,
      describeBox(boxColors.slice(0, split)),
      describeBox(boxColors.slice(split)),
    );
  }
  return [
    ...exact,
    ...boxes.map(([boxColors]) => {
      let average = 0;
      for (const shift of CHANNEL_SHIFTS) {
        let sum = 0;
        let total = 0;
        for (const [color, count] of boxColors) {
          sum += ((color >>> shift) & 0xff) * count;
          total += count;
        }
        average |= Math.round(sum / total) << shift;
      }
      return average;
    }),
  ];
}

function describeBox(colors: ColorCount[]): Box {
  let shift = 0;
  let range = 0;
  for (const channelShift of CHANNEL_SHIFTS) {
    let minimum = 255;
    let maximum = 0;
    for (const [color] of colors) {
      const value = (color >>> channelShift) & 0xff;
      minimum = Math.min(minimum, value);
      maximum = Math.max(maximum, value);
    }
    if (maximum - minimum > range) {
      range = maximum - minimum;
      shift = channelShift;
    }
  }
  return [colors, shift, range];
}

function nearestColor(palette: readonly number[], color: number): number {
  let nearest = 0;
  let nearestDistance = Infinity;
  for (let index = 0; index < palette.length; index++) {
    const candidate = palette[index]!;
    const red = ((candidate >>> 16) & 0xff) - ((color >>> 16) & 0xff);
    const green = ((candidate >>> 8) & 0xff) - ((color >>> 8) & 0xff);
    const blue = (candidate & 0xff) - (color & 0xff);
    const distance = red * red + green * green + blue * blue;
    if (distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Writes variable-width LZW image data in sub-blocks of up to 255 bytes. */
function writeLZW(output: BitWriter, indices: Uint8Array, minimumCodeSize: number): void {
  const writer = new BitWriter();
  const clearCode = 1 << minimumCodeSize;
  const endCode = clearCode + 1;
  // Maps `prefix code << minimumCodeSize | index` to the code of that string. Codes 0 to `endCode`
  // are never stored, so 0 means no entry.
  const table = new Uint16Array(MAX_CODE << minimumCodeSize);
  const keys = new Int32Array(MAX_CODE);
  let keyCount = 0;
  let nextCode = endCode + 1;
  let codeSize = minimumCodeSize + 1;
  const emit = (code: number) => writer.write(code, codeSize);

  emit(clearCode);
  let current = indices[0]!;
  for (let index = 1; index < indices.length; index++) {
    const value = indices[index]!;
    const key = (current << minimumCodeSize) | value;
    const code = table[key]!;
    if (code !== 0) {
      current = code;
      continue;
    }
    emit(current);
    if (nextCode === MAX_CODE) {
      emit(clearCode);
      for (let keyIndex = 0; keyIndex < keyCount; keyIndex++) table[keys[keyIndex]!] = 0;
      keyCount = 0;
      nextCode = endCode + 1;
      codeSize = minimumCodeSize + 1;
    } else {
      // Decoders add each entry one code later, so the code size grows before the first entry
      // that needs the extra bit.
      if (nextCode >= 1 << codeSize) codeSize++;
      table[key] = nextCode++;
      keys[keyCount++] = key;
    }
    current = value;
  }
  emit(current);
  emit(endCode);
  writer.write(0, 7);
  const bytes = writer.finish();

  for (let start = 0; start < bytes.length; start += 255) {
    // Each sub-block starts with its length.
    const end = Math.min(start + 255, bytes.length);
    output.push(end - start);
    for (let index = start; index < end; index++) output.push(bytes[index]!);
  }
  output.push(0);
}
