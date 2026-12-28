import {type QRCodeCenterImageBox, createQRCodeCenterImagePlacement} from '../drawing/center-image';
import type {QRCodeDrawing, QRCodeStylePart} from '../drawing/types';
import {QRCodeError} from '../error';
import type {QRCodeCenterImageLayout} from '../types';
import {blendPixel} from './blend';
import {type DecodedImage, type Inflate, MAX_PNG_PIXELS, decodePNG, readPNGDimensions} from './png';
import {scaleImage} from './scale';
import type {RGBAImage} from './types';

/** Clears the modules behind a raster center image and draws it into the rendered pixels. */
export type RasterCenterImageRenderer = {
  readonly part: QRCodeStylePart;
  draw(image: RGBAImage, drawing: QRCodeDrawing): void;
};

const MAX_CENTER_IMAGE_BYTES = 16 * 1024 * 1024;

/**
 * Validates the layout and PNG bytes of a raster center image, decodes them once, and returns its
 * renderer. `inflate` decompresses the PNG data.
 */
export function createRasterCenterImage(
  source: Uint8Array,
  layout: QRCodeCenterImageLayout | undefined,
  inflate: Inflate,
): RasterCenterImageRenderer {
  const image = decodeImageSource(source, inflate);
  const {part, place} = createQRCodeCenterImagePlacement(layout, image.width / image.height);
  let scaled = image;
  return {
    part,
    draw(target, drawing) {
      const {x, y, width, height} = fitPixels(place(drawing), drawing.moduleSize);
      let fitted = scaled;
      if (fitted.width !== width || fitted.height !== height) {
        fitted = scaleImage(image, width, height);
        // Kept for the next render, unless that takes more memory than the image itself.
        if (fitted.data.length <= image.data.length) scaled = fitted;
      }
      compositeImage(target, fitted, x, y);
    },
  };
}

function decodeImageSource(source: Uint8Array, inflate: Inflate): DecodedImage {
  if (source.length > MAX_CENTER_IMAGE_BYTES) {
    throw new QRCodeError(
      'INVALID_IMAGE_SOURCE',
      `QR code PNG image source must not exceed ${MAX_CENTER_IMAGE_BYTES} bytes`,
    );
  }
  const dimensions = readPNGDimensions(source);
  if (dimensions) assertImageDimensions(dimensions.width, dimensions.height);
  try {
    const image = decodePNG(source, inflate);
    assertImageDimensions(image.width, image.height);
    return image;
  } catch (error) {
    throw new QRCodeError(
      'INVALID_IMAGE_SOURCE',
      'QR code PNG image source must contain valid PNG bytes',
      {cause: error},
    );
  }
}

function assertImageDimensions(width: number, height: number): void {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width * height > MAX_PNG_PIXELS
  ) {
    throw new QRCodeError(
      'INVALID_IMAGE_SOURCE',
      `QR code PNG image source must not exceed ${MAX_PNG_PIXELS} pixels`,
    );
  }
}

/** Rounds the image box to whole output pixels, keeping it centered. */
function fitPixels(box: QRCodeCenterImageBox, moduleSize: number): QRCodeCenterImageBox {
  const fittedWidth = box.width * moduleSize;
  const fittedHeight = box.height * moduleSize;
  const width = Math.max(1, Math.round(fittedWidth));
  const height = Math.max(1, Math.round(fittedHeight));
  return {
    x: Math.round(box.x * moduleSize + (fittedWidth - width) / 2),
    y: Math.round(box.y * moduleSize + (fittedHeight - height) / 2),
    width,
    height,
  };
}

/** Composites the image into the output pixels, clipped to the output. */
function compositeImage(
  target: RGBAImage,
  {width, height, data}: DecodedImage,
  startX: number,
  startY: number,
): void {
  const color: [number, number, number, number] = [0, 0, 0, 0];
  for (let y = Math.max(0, -startY); y < Math.min(height, target.height - startY); y++) {
    for (let x = Math.max(0, -startX); x < Math.min(width, target.width - startX); x++) {
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 4; channel++) color[channel] = data[index + channel]!;
      blendPixel(target, (startY + y) * target.width + startX + x, color, 1);
    }
  }
}
