import type {QRCodeGIFOutputOptions, QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';
import {ɵcreateGIFEncoder as createGIFEncoder} from '@qrcodesdk/core/internal/gif';

import {encodeCanvasDataURL} from './encoded-data-url';
import {type QRCodeImageRendererOptions, createImageRenderer} from './image-base';

export type QRCodeGIFImageRendererOptions = QRCodeImageRendererOptions & QRCodeGIFOutputOptions;
export type QRCodeGIFImageOptions = QRCodeGIFImageRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

/**
 * Renders an image element backed by a single-frame GIF data URL. GIF supports 256 colors and
 * binary transparency, so prefer PNG or WebP for transparent backgrounds and photographic center
 * images.
 */
export function QRCodeGIFImageRenderer(
  options?: QRCodeGIFImageRendererOptions,
): QRCodeRenderer<HTMLImageElement> {
  const encode = createGIFEncoder(options);
  return createImageRenderer(options, (canvas) => encodeCanvasDataURL(canvas, 'image/gif', encode));
}

export type {QRCodeImageAccessibilityOptions, QRCodeImageRendererOptions} from './image-base';
