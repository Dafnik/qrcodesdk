import type {DecodedImage} from './png';

/**
 * The source rows or columns that one output row or column covers, from `start` on, with the
 * covered size of each and the sum of these sizes.
 */
type Span = {readonly start: number; readonly weights: Int32Array; readonly total: number};

/**
 * Scales an image to the given size. Scaling down averages the covered area of the source, and
 * scaling up interpolates linearly. An image that already has the size keeps its exact pixels.
 *
 * Colors are weighted by their alpha, so transparent pixels do not bleed into the edges. All sums
 * are integers below 2 ** 53, so every engine returns the same pixels.
 */
export function scaleImage(source: DecodedImage, width: number, height: number): DecodedImage {
  const {width: sourceWidth, height: sourceHeight, data: pixels} = source;
  const data = new Uint8Array(width * height * 4);
  const columns = coveredSpans(sourceWidth, width);
  let target = 0;
  for (const row of coveredSpans(sourceHeight, height)) {
    for (const {start, weights, total} of columns) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let y = 0; y < row.weights.length; y++) {
        // Each source row is summed up first, which leaves less work per source pixel.
        let rowRed = 0;
        let rowGreen = 0;
        let rowBlue = 0;
        let rowAlpha = 0;
        let index = ((row.start + y) * sourceWidth + start) * 4;
        for (let x = 0; x < weights.length; x++, index += 4) {
          const weight = pixels[index + 3]! * weights[x]!;
          rowRed += pixels[index]! * weight;
          rowGreen += pixels[index + 1]! * weight;
          rowBlue += pixels[index + 2]! * weight;
          rowAlpha += weight;
        }
        const rowWeight = row.weights[y]!;
        red += rowRed * rowWeight;
        green += rowGreen * rowWeight;
        blue += rowBlue * rowWeight;
        alpha += rowAlpha * rowWeight;
      }
      // Fully transparent pixels stay zero.
      if (alpha > 0) {
        data[target] = Math.round(red / alpha);
        data[target + 1] = Math.round(green / alpha);
        data[target + 2] = Math.round(blue / alpha);
        data[target + 3] = Math.round(alpha / (total * row.total));
      }
      target += 4;
    }
  }
  return {width, height, data};
}

/**
 * Returns the source pixels that each output pixel covers along one axis. When scaling up, an
 * output pixel covers one source pixel around its center, which equals linear interpolation.
 */
function coveredSpans(sourceSize: number, targetSize: number): Span[] {
  // Positions count in 1 / (2 * targetSize) of a source pixel, which keeps them integers.
  const pixel = 2 * targetSize;
  const reach = Math.max(sourceSize, targetSize);
  return Array.from({length: targetSize}, (_, index) => {
    const center = (2 * index + 1) * sourceSize;
    const from = Math.max(0, center - reach);
    const to = Math.min(sourceSize * pixel, center + reach);
    const start = Math.floor(from / pixel);
    const weights = new Int32Array(Math.ceil(to / pixel) - start);
    for (let offset = 0; offset < weights.length; offset++) {
      const position = (start + offset) * pixel;
      weights[offset] = Math.min(to, position + pixel) - Math.max(from, position);
    }
    return {start, weights, total: to - from};
  });
}
