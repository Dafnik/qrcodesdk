import type {QRCodeMatrix, QRCodeRenderer} from '@qrcodesdk/core';
import {
  type ɵGIFOutputOptions as GIFOutputOptions,
  ɵcreateGIFEncoder as createGIFEncoder,
} from '@qrcodesdk/core/internal/gif';

import {toBuffer} from './pixels';
import {type QRCodeRasterRendererOptions, createRGBARenderer} from './render-rgba';

export type QRCodeGIFRendererOptions = QRCodeRasterRendererOptions & GIFOutputOptions;

/**
 * Renders single-frame GIF bytes. GIF supports 256 colors and binary transparency, so prefer PNG or
 * WebP for transparent backgrounds and photographic center images.
 */
export function QRCodeGIFRenderer(options?: QRCodeGIFRendererOptions): QRCodeRenderer<Buffer> {
  const render = createRGBARenderer(options);
  const encode = createGIFEncoder(options);
  return (matrix: QRCodeMatrix) => toBuffer(encode(render(matrix)));
}
