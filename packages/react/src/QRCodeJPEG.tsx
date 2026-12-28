import {
  QRCodeJPEGImageRenderer,
  type QRCodeJPEGImageRendererOptions,
} from '@qrcodesdk/browser/jpeg';

import {createQRCodeImageComponent} from './create-qrcode-image';
import type {QRCodeBaseProps, QRCodeComponentOptions} from './types';

export type QRCodeJPEGImageOptions = QRCodeComponentOptions<QRCodeJPEGImageRendererOptions>;
export type QRCodeJPEGProps = QRCodeBaseProps<QRCodeJPEGImageOptions>;

/** Renders the QR code as an image element backed by a JPEG data URL. */
export const QRCodeJPEG = /* @__PURE__ */ createQRCodeImageComponent<QRCodeJPEGImageOptions>(
  'QRCodeJPEG',
  QRCodeJPEGImageRenderer,
);
