import type {QRCodeMatrix, QRCodeRenderer} from '@qrcodesdk/core';
import {
  type ɵJPEGOutputOptions as JPEGOutputOptions,
  ɵcreateJPEGEncoder as createJPEGEncoder,
} from '@qrcodesdk/core/internal/jpeg';

import {toBuffer} from './pixels';
import {type QRCodeRasterRendererOptions, createRGBARenderer} from './render-rgba';

export type QRCodeJPEGRendererOptions = QRCodeRasterRendererOptions & JPEGOutputOptions;

/**
 * Renders baseline JPEG bytes. JPEG is lossy and has no transparency, so transparent pixels are
 * blended onto the matte color. Prefer PNG or WebP unless JPEG is required.
 */
export function QRCodeJPEGRenderer(options?: QRCodeJPEGRendererOptions): QRCodeRenderer<Buffer> {
  const render = createRGBARenderer(options);
  const encode = createJPEGEncoder(options);
  return (matrix: QRCodeMatrix) => toBuffer(encode(render(matrix)));
}
