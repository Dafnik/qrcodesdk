import {QRCodePNGImageRenderer, type QRCodePNGImageRendererOptions} from '@qrcodesdk/browser/png';

import {createQRCodeImageComponent} from './create-qrcode-image';
import type {QRCodeBaseProps, QRCodeComponentOptions} from './types';

export type QRCodePNGImageOptions = QRCodeComponentOptions<QRCodePNGImageRendererOptions>;
export type QRCodePNGProps = QRCodeBaseProps<QRCodePNGImageOptions>;

/** Renders the QR code as an image element backed by a PNG data URL. */
export const QRCodePNG = /* @__PURE__ */ createQRCodeImageComponent<QRCodePNGImageOptions>(
  'QRCodePNG',
  QRCodePNGImageRenderer,
);
