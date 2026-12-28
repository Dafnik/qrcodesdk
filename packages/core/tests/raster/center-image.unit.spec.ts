import {describe, expect, test} from 'vite-plus/test';

import type {QRCodeDrawing} from '../../src/drawing/types';
import {createRasterCenterImage} from '../../src/raster/center-image';
import {type DecodedImage, encodePNG} from '../../src/raster/png';
import {scaleImage} from '../../src/raster/scale';
import {zlibDeflate, zlibInflate} from '../../src/raster/zlib';

type Pixel = readonly [red: number, green: number, blue: number, alpha: number];

function createImage(
  width: number,
  height: number,
  pixel: (x: number, y: number) => Pixel,
): DecodedImage {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4);
  }
  return {width, height, data};
}

/** Deterministic noise with every alpha value, including 0. */
function noise(width: number, height: number): DecodedImage {
  let seed = width * 31 + height;
  const next = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return (seed >> 16) & 255;
  };
  return createImage(width, height, () => [next(), next(), next(), next()]);
}

function pixels({data}: Pick<DecodedImage, 'data'>): number[][] {
  return Array.from({length: data.length / 4}, (_, index) => [
    ...data.subarray(index * 4, index * 4 + 4),
  ]);
}

const gray = (value: number): Pixel => [value, value, value, 255];
const reds = (image: DecodedImage) => pixels(image).map(([red]) => red);

describe('scaleImage', () => {
  test('averages every covered source pixel when scaling down', () => {
    // One bright pixel in each 4 x 4 block, which picking single pixels would miss or enlarge.
    const source = createImage(8, 8, (x, y) => gray(x % 4 === 3 && y % 4 === 2 ? 240 : 0));
    expect(pixels(scaleImage(source, 2, 2))).toEqual(Array(4).fill([15, 15, 15, 255]));
  });

  test('weights partly covered source pixels by their covered area', () => {
    // Each output pixel covers one and a half source pixels.
    const row = createImage(3, 1, (x) => gray([30, 90, 240][x]!));
    expect(reds(scaleImage(row, 2, 1))).toEqual([50, 190]);
    const column = createImage(1, 3, (_x, y) => gray([30, 90, 240][y]!));
    expect(reds(scaleImage(column, 1, 2))).toEqual([50, 190]);
  });

  test('interpolates linearly when scaling up', () => {
    const row = createImage(2, 1, (x) => gray(x * 200));
    expect(reds(scaleImage(row, 4, 1))).toEqual([0, 50, 150, 200]);
    const column = createImage(1, 2, (_x, y) => gray(y * 200));
    expect(reds(scaleImage(column, 1, 4))).toEqual([0, 50, 150, 200]);
  });

  test('ignores the color of transparent pixels', () => {
    const source = createImage(4, 4, (x) => (x < 1 ? [0, 255, 0, 0] : [200, 10, 30, 255]));
    expect(pixels(scaleImage(source, 2, 1))).toEqual([
      [200, 10, 30, 128],
      [200, 10, 30, 255],
    ]);
    for (const [red, green, blue, alpha] of pixels(scaleImage(source, 11, 9))) {
      expect([red, green, blue]).toEqual(alpha === 0 ? [0, 0, 0] : [200, 10, 30]);
    }
  });

  test('weights colors by their alpha', () => {
    const source = createImage(2, 1, (x) => (x === 0 ? [255, 0, 0, 255] : [0, 0, 255, 51]));
    expect(pixels(scaleImage(source, 1, 1))).toEqual([[213, 0, 43, 153]]);
  });

  test.each([
    [7, 5, 3, 2],
    [100, 40, 37, 15],
    [5, 7, 23, 31],
    [40, 3, 20, 9],
  ])('keeps a solid color exactly from %i x %i to %i x %i', (width, height, toWidth, toHeight) => {
    const color: Pixel = [1, 127, 254, 255];
    const scaled = scaleImage(
      createImage(width, height, () => color),
      toWidth,
      toHeight,
    );
    expect(pixels(scaled)).toEqual(Array(toWidth * toHeight).fill([...color]));
  });

  test('keeps exact sums for the largest sources', {timeout: 20_000}, () => {
    const source = {width: 4096, height: 4096, data: new Uint8Array(4096 * 4096 * 4).fill(255)};
    expect(pixels(scaleImage(source, 3, 1))).toEqual(Array(3).fill([255, 255, 255, 255]));
    const narrow = {width: 16_777_216, height: 1, data: source.data};
    expect(pixels(scaleImage(narrow, 3, 1))).toEqual(Array(3).fill([255, 255, 255, 255]));
  });

  test.each([
    [31, 17, 12, 7],
    [16, 16, 5, 5],
    [9, 13, 8, 12],
  ])(
    'matches the exact area average from %i x %i to %i x %i',
    (width, height, toWidth, toHeight) => {
      const source = noise(width, height);
      const overlap = (index: number, size: number, start: number, end: number) =>
        Math.max(0, Math.min(end, (index + 1) * size) - Math.max(start, index * size));
      const expected = createImage(toWidth, toHeight, (x, y) => {
        // Fractions of the source area, summed over all source pixels.
        let total = 0;
        const sums = [0, 0, 0, 0];
        pixels(source).forEach((color, index) => {
          const area =
            overlap(index % width, toWidth, x * width, (x + 1) * width) *
            overlap(Math.floor(index / width), toHeight, y * height, (y + 1) * height);
          total += area;
          for (let channel = 0; channel < 3; channel++) {
            sums[channel]! += color[channel]! * color[3]! * area;
          }
          sums[3]! += color[3]! * area;
        });
        const [red, green, blue, alpha] = sums as [number, number, number, number];
        return [
          Math.round(red / alpha),
          Math.round(green / alpha),
          Math.round(blue / alpha),
          Math.round(alpha / total),
        ];
      });
      expect(pixels(scaleImage(source, toWidth, toHeight))).toEqual(pixels(expected));
    },
  );
});

describe('createRasterCenterImage', () => {
  /** Draws the image into a square symbol without a quiet zone, over an opaque background. */
  function draw(
    centerImage: ReturnType<typeof createRasterCenterImage>,
    moduleSize: number,
    options: {modules?: number; quietZone?: number; canvas?: number; background?: number} = {},
  ): DecodedImage {
    const {modules = 10, quietZone = 0, background = 255} = options;
    const canvas = options.canvas ?? modules * moduleSize;
    const target = {
      width: canvas,
      height: canvas,
      data: new Uint8Array(canvas * canvas * 4).fill(background),
    };
    const drawing = {moduleWidth: modules, moduleHeight: modules, quietZone, moduleSize};
    centerImage.draw(target, drawing as QRCodeDrawing);
    return target;
  }
  const create = (image: DecodedImage, size: number) =>
    createRasterCenterImage(encodePNG(image, zlibDeflate), {size}, zlibInflate);
  const at = ({width, data}: DecodedImage, x: number, y: number) => [
    ...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4),
  ];

  test('keeps the pixels of an image at exactly the output size', () => {
    const image = noise(20, 20);
    // On a transparent output, every visible pixel keeps its exact color and alpha.
    const transparent = draw(create(image, 0.5), 4, {background: 0});
    const opaque = createImage(20, 20, (x, y) => [x * 12, y * 12, 77, 255]);
    const composited = draw(create(opaque, 0.5), 4);
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        const color = at(image, x, y);
        expect(at(transparent, 10 + x, 10 + y)).toEqual(color[3] === 0 ? [0, 0, 0, 0] : color);
        expect(at(composited, 10 + x, 10 + y)).toEqual(at(opaque, x, y));
      }
    }
  });

  test('fills only the fitted box, with a rounded position', () => {
    const image = createImage(30, 10, () => [200, 0, 0, 255]);
    // The box is 11.2 x 3.73 pixels in a 28 pixel output, so 11 x 4 pixels from (9, 12) on.
    const output = draw(create(image, 0.4), 4, {modules: 7});
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const inside = x >= 9 && x < 20 && y >= 12 && y < 16;
        expect(at(output, x, y)).toEqual(inside ? [200, 0, 0, 255] : [255, 255, 255, 255]);
      }
    }
  });

  test('clips the image at the edges of the output', () => {
    const image = noise(80, 80);
    const complete = draw(create(image, 1), 4);
    const topLeft = draw(create(image, 1), 4, {quietZone: -2, canvas: 20});
    const bottomRight = draw(create(image, 1), 4, {quietZone: 2, canvas: 20});
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        expect(at(topLeft, x, y)).toEqual(at(complete, x + 8, y + 8));
        const inside = x >= 8 && y >= 8;
        expect(at(bottomRight, x, y)).toEqual(
          inside ? at(complete, x - 8, y - 8) : [255, 255, 255, 255],
        );
      }
    }
  });

  test('draws the same pixels when one center image is reused for several sizes', () => {
    const image = noise(24, 24);
    const reused = create(image, 0.5);
    for (const moduleSize of [2, 3, 2, 2, 12, 2, 12, 3]) {
      expect(draw(reused, moduleSize)).toEqual(draw(create(image, 0.5), moduleSize));
    }
  });
});
