import type {QRCodeJPEGOutputOptions} from '@qrcodesdk/core';
import {ɵcreateJPEGEncoder as createJPEGEncoder} from '@qrcodesdk/core/internal/jpeg';

import {type QRCodeImageOptions, createQRCodeImageComponent} from './create-qrcode-image';
import type {QRCodeImageProps} from './types';

export type QRCodeJPEGImageOptions = QRCodeImageOptions & QRCodeJPEGOutputOptions;
export type QRCodeJPEGProps = QRCodeImageProps<QRCodeJPEGImageOptions>;

/**
 * Renders the QR code as an image backed by a baseline JPEG data URL. JPEG is lossy and has no
 * transparency, so transparent pixels are blended onto the matte color. Prefer PNG or WebP unless
 * JPEG is required.
 */
export const QRCodeJPEG = /* @__PURE__ */ createQRCodeImageComponent<QRCodeJPEGImageOptions>(
  'QRCodeJPEG',
  'image/jpeg',
  createJPEGEncoder,
);
