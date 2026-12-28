import {createQRCodeStyler} from '../drawing/styler';
import type {QRCodeDrawingLayer} from '../drawing/types';
import {QRCodeError} from '../error';
import {type QRCodeRGBA, parseQRCodeColor} from '../styling';
import type {QRCodeMatrix, QRCodeVisualStyle} from '../types';
import {blendPixel} from './blend';
import type {RasterCenterImageRenderer} from './center-image';
import {type Coverage, rasterizeShapePath} from './shape';
import type {RGBAImage} from './types';

/** RGBA pixels drawn by a raster renderer, backed by a writable byte array. */
export type RenderedRGBAImage = RGBAImage & {readonly data: Uint8Array};

/** Pixels as one packed word each, which share the buffer of the rendered bytes. */
type Canvas = {readonly pixels: Int32Array; readonly width: number; readonly height: number};

/** How one layer's color is written: its packed word where opaque, or blended. */
type Paint = {
  readonly opaque: boolean;
  readonly packed: number;
  readonly blend: (destination: number, coverage: number) => number;
};

// 8192 x 8192 pixels. Pixels and coverage need 8 bytes per pixel, so larger output risks exhausting
// memory instead of failing with an error.
const MAX_OUTPUT_PIXELS = 67_108_864;

/** Creates a renderer that draws a QR code into RGBA pixels for the raster encoders. */
export function createRGBARenderer(
  style: QRCodeVisualStyle | undefined,
  centerImage: RasterCenterImageRenderer | undefined,
): (matrix: QRCodeMatrix) => RenderedRGBAImage {
  const draw = createQRCodeStyler(style, [centerImage?.part]);
  // Shape paths repeat across renders at one module size, so each is rasterized once.
  const coverages = new Map<string, Coverage>();

  return (matrix: QRCodeMatrix) => {
    const drawing = draw(matrix);
    const {moduleSize: scale, outputWidth: width, outputHeight: height} = drawing;
    if (width * height > MAX_OUTPUT_PIXELS) {
      throw new QRCodeError(
        'INVALID_OPTIONS',
        `QR code raster output must not exceed ${MAX_OUTPUT_PIXELS} pixels, received ${width} x ${height}`,
        {details: {field: 'dimensions', value: [width, height]}},
      );
    }
    const canvas: Canvas = {pixels: new Int32Array(width * height), width, height};
    // The image starts transparent, so the background is copied rather than blended.
    const background = packColor(parseQRCodeColor(drawing.background));
    canvas.pixels.fill(background);
    const styleColors = [background];

    // Coverage from 0 upward, which the composite step clears again.
    let coverage: Float32Array | undefined;
    for (const layer of drawing.layers) {
      const color = parseQRCodeColor(layer.color);
      const paint: Paint = {
        opaque: color[3] === 255,
        packed: packColor(color),
        blend: createBlender(color),
      };
      styleColors.push(paint.blend(background, 1));
      // Whole pixels are filled directly. Each color layer is composited once, including where
      // adjacent pieces share a partially covered pixel.
      if (layer.tiles.length === 0 && !layer.fractional) {
        fillRects(canvas, layer.rects, scale, paint);
        continue;
      }
      coverage ??= new Float32Array(canvas.pixels.length);
      const [top, bottom] = accumulateCoverage(canvas, coverage, layer, scale, coverages);
      composite(canvas, coverage, top, bottom, paint);
    }

    const image: RenderedRGBAImage = {
      width,
      height,
      data: new Uint8Array(canvas.pixels.buffer),
      styleColors: new Uint8Array(Int32Array.from(styleColors).buffer),
    };
    centerImage?.draw(image, drawing);
    return image;
  };
}

/** Reads the color's bytes back as one word, which keeps it independent of endianness. */
function packColor(color: QRCodeRGBA): number {
  return new Int32Array(Uint8Array.from(color).buffer)[0]!;
}

/** Fills rectangles that cover whole pixels. */
function fillRects(
  {pixels, width, height}: Canvas,
  rects: readonly number[],
  scale: number,
  {opaque, packed, blend}: Paint,
): void {
  for (let index = 0; index < rects.length; index += 4) {
    const x = rects[index]! * scale;
    const y = rects[index + 1]! * scale;
    const startX = Math.max(0, x);
    const endX = Math.min(width, x + rects[index + 2]! * scale);
    const endY = Math.min(height, y + rects[index + 3]! * scale);
    for (let row = Math.max(0, y); row < endY; row++) {
      for (let pixel = row * width + startX, end = row * width + endX; pixel < end; pixel++) {
        pixels[pixel] = opaque ? packed : blend(pixels[pixel]!, 1);
      }
    }
  }
}

/**
 * Adds the layer's rectangles and shaped tiles to the coverage, and returns the range of rows it
 * covers.
 */
function accumulateCoverage(
  {width, height}: Canvas,
  coverage: Float32Array,
  {rects, tiles}: QRCodeDrawingLayer,
  scale: number,
  coverages: Map<string, Coverage>,
): [top: number, bottom: number] {
  let top = height;
  let bottom = 0;
  for (let index = 0; index < rects.length; index += 4) {
    const y = rects[index + 1]! * scale;
    const rectHeight = rects[index + 3]! * scale;
    top = Math.min(top, Math.max(0, Math.floor(y)));
    bottom = Math.max(bottom, Math.min(height, Math.ceil(y + rectHeight)));
    coverRect(
      coverage,
      width,
      height,
      rects[index]! * scale,
      y,
      rects[index + 2]! * scale,
      rectHeight,
    );
  }
  for (const [path, positions] of tiles) {
    let tile: Coverage | undefined;
    let lastX = Number.NaN;
    let lastY = Number.NaN;
    for (let index = 0; index < positions.length; index += 2) {
      const pixelX = positions[index]! * scale;
      const pixelY = positions[index + 1]! * scale;
      const originX = Math.floor(pixelX);
      const originY = Math.floor(pixelY);
      const offsetX = pixelX - originX;
      const offsetY = pixelY - originY;
      if (offsetX !== lastX || offsetY !== lastY) {
        lastX = offsetX;
        lastY = offsetY;
        const key = `${path.data}:${offsetX},${offsetY}`;
        tile = coverages.get(key);
        if (!tile)
          coverages.set(key, (tile = rasterizeShapePath(path.data, scale, offsetX, offsetY)));
      }
      top = Math.min(top, Math.max(0, originY + tile!.y));
      bottom = Math.max(bottom, Math.min(height, originY + tile!.y + tile!.height));
      blitCoverage(width, height, coverage, tile!, originX, originY);
    }
  }
  return [top, bottom];
}

/** Paints the covered pixels of rows `top` to `bottom` and clears their coverage. */
function composite(
  {pixels, width}: Canvas,
  coverage: Float32Array,
  top: number,
  bottom: number,
  {opaque, packed, blend}: Paint,
): void {
  for (let index = top * width; index < bottom * width; index++) {
    const value = coverage[index]!;
    if (value === 0) continue;
    coverage[index] = 0;
    if (value >= 1 && opaque) pixels[index] = packed;
    else pixels[index] = blend(pixels[index]!, Math.min(1, value));
  }
}

/**
 * Returns a function that blends the color over one packed pixel. Most pixels share few
 * destination colors, so the result for the last destination is kept for each multiple of 1/16.
 */
function createBlender(color: QRCodeRGBA): Paint['blend'] {
  const pixel = new Int32Array(1);
  const image: RenderedRGBAImage = {width: 1, height: 1, data: new Uint8Array(pixel.buffer)};
  const destinations = new Float64Array(17).fill(Number.NaN);
  const results = new Int32Array(17);
  return (destination, coverage) => {
    const sixteenths = coverage * 16;
    const cached = Number.isInteger(sixteenths);
    if (cached && destinations[sixteenths] === destination) return results[sixteenths]!;
    pixel[0] = destination;
    blendPixel(image, 0, color, coverage);
    if (cached) {
      destinations[sixteenths] = destination;
      results[sixteenths] = pixel[0]!;
    }
    return pixel[0]!;
  };
}

/** Adds the area of a rectangle in each pixel to the coverage. */
function coverRect(
  coverage: Float32Array,
  imageWidth: number,
  imageHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const startX = Math.max(0, Math.floor(x));
  const startY = Math.max(0, Math.floor(y));
  const endX = Math.min(imageWidth, Math.ceil(x + width));
  const endY = Math.min(imageHeight, Math.ceil(y + height));
  const aligned =
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    Number.isInteger(width) &&
    Number.isInteger(height);
  for (let row = startY; row < endY; row++) {
    const offset = row * imageWidth;
    const vertical = Math.min(row + 1, y + height) - Math.max(row, y);
    for (let column = startX; column < endX; column++) {
      // Whole pixels are covered once, even where adjacent pieces add up to more.
      if (aligned) coverage[offset + column] = 1;
      else
        coverage[offset + column]! +=
          (Math.min(column + 1, x + width) - Math.max(column, x)) * vertical;
    }
  }
}

function blitCoverage(
  imageWidth: number,
  imageHeight: number,
  target: Float32Array,
  {x, y, width, height, samples}: Coverage,
  originX: number,
  originY: number,
): void {
  const left = originX + x;
  const top = originY + y;
  const startColumn = Math.max(0, -left);
  const endColumn = Math.min(width, imageWidth - left);
  for (let row = Math.max(0, -top); row < Math.min(height, imageHeight - top); row++) {
    const offset = (top + row) * imageWidth + left;
    for (let column = startColumn, source = row * width; column < endColumn; column++) {
      const count = samples[source + column]!;
      if (count !== 0) target[offset + column]! += count / 16;
    }
  }
}
