import type {QRCodeJPEGOutputOptions, QRCodeMatrix, QRCodeRenderer} from '@qrcodesdk/core';
import {ɵcreateJPEGEncoder as createJPEGEncoder} from '@qrcodesdk/core/internal/jpeg';

import {toBuffer} from './pixels';
import {type QRCodeRasterRendererOptions, createRGBARenderer} from './render-rgba';

export type QRCodeJPEGRendererOptions = QRCodeRasterRendererOptions & QRCodeJPEGOutputOptions;

/**
 * Renders baseline JPEG bytes. JPEG is lossy and has no transparency, so transparent pixels are
 * blended onto the matte color. Prefer PNG or WebP unless JPEG is required.
 */
export function QRCodeJPEGRenderer(options?: QRCodeJPEGRendererOptions): QRCodeRenderer<Buffer> {
  const render = createRGBARenderer(options);
  const encode = createJPEGEncoder(options);
  return (matrix: QRCodeMatrix) => toBuffer(encode(render(matrix)));
}
