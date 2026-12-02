import {type QRCodePNGImageOptions, QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import type {Component} from 'solid-js';

import {createQRCodeImageComponent} from './create-qrcode-image.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodePNGProps = QRCodeDownloadProps<QRCodePNGImageOptions>;

export const QRCodePNG: Component<QRCodePNGProps> =
  /* @__PURE__ */ createQRCodeImageComponent(QRCodePNGImageRenderer);
