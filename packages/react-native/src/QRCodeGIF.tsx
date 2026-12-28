import type {QRCodeGIFOutputOptions} from '@qrcodesdk/core';
import {ɵcreateGIFEncoder as createGIFEncoder} from '@qrcodesdk/core/internal/gif';

import {type QRCodeImageOptions, createQRCodeImageComponent} from './create-qrcode-image';
import type {QRCodeImageProps} from './types';

export type QRCodeGIFImageOptions = QRCodeImageOptions & QRCodeGIFOutputOptions;
export type QRCodeGIFProps = QRCodeImageProps<QRCodeGIFImageOptions>;

/**
 * Renders the QR code as an image backed by a single-frame GIF data URL. GIF supports 256 colors
 * and binary transparency, so prefer PNG or WebP for transparent backgrounds and photographic
 * center images.
 */
export const QRCodeGIF = /* @__PURE__ */ createQRCodeImageComponent<QRCodeGIFImageOptions>(
  'QRCodeGIF',
  'image/gif',
  createGIFEncoder,
);
