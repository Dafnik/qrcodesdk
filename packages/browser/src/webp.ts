import type {QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';
import {ɵencodeWebP as encodeWebP} from '@qrcodesdk/core/internal/webp';

import {encodeCanvasDataURL} from './encoded-data-url';
import {type QRCodeImageRendererOptions, createImageRenderer} from './image-base';

export type QRCodeWebPImageRendererOptions = QRCodeImageRendererOptions;
export type QRCodeWebPImageOptions = QRCodeWebPImageRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

/** Renders an image element backed by a lossless WebP data URL. */
export function QRCodeWebPImageRenderer(
  options?: QRCodeWebPImageRendererOptions,
): QRCodeRenderer<HTMLImageElement> {
  return createImageRenderer(options, (canvas) =>
    encodeCanvasDataURL(canvas, 'image/webp', encodeWebP),
  );
}

export type {QRCodeImageAccessibilityOptions, QRCodeImageRendererOptions} from './image-base';
