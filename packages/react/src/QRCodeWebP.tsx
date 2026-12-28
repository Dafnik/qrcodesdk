import {
  QRCodeWebPImageRenderer,
  type QRCodeWebPImageRendererOptions,
} from '@qrcodesdk/browser/webp';

import {createQRCodeImageComponent} from './create-qrcode-image';
import type {QRCodeBaseProps, QRCodeComponentOptions} from './types';

export type QRCodeWebPImageOptions = QRCodeComponentOptions<QRCodeWebPImageRendererOptions>;
export type QRCodeWebPProps = QRCodeBaseProps<QRCodeWebPImageOptions>;

/** Renders the QR code as an image element backed by a WebP data URL. */
export const QRCodeWebP = /* @__PURE__ */ createQRCodeImageComponent<QRCodeWebPImageOptions>(
  'QRCodeWebP',
  QRCodeWebPImageRenderer,
);
