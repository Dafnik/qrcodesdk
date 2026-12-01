import type {QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';
import {
  type ɵJPEGOutputOptions as JPEGOutputOptions,
  ɵcreateJPEGEncoder as createJPEGEncoder,
} from '@qrcodesdk/core/internal/jpeg';

import {encodeCanvasDataURL} from './encoded-data-url';
import {type QRCodeImageRendererOptions, createImageRenderer} from './image-base';

export type QRCodeJPEGImageRendererOptions = QRCodeImageRendererOptions & JPEGOutputOptions;
export type QRCodeJPEGImageOptions = QRCodeJPEGImageRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

/**
 * Renders an image element backed by a baseline JPEG data URL. JPEG is lossy and has no
 * transparency, so transparent pixels are blended onto the matte color. Prefer PNG or WebP unless
 * JPEG is required.
 */
export function QRCodeJPEGImageRenderer(
  options?: QRCodeJPEGImageRendererOptions,
): QRCodeRenderer<HTMLImageElement> {
  const encode = createJPEGEncoder(options);
  return createImageRenderer(options, (canvas) =>
    encodeCanvasDataURL(canvas, 'image/jpeg', encode),
  );
}

export type {QRCodeImageAccessibilityOptions, QRCodeImageRendererOptions} from './image-base';
