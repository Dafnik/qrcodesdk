import {type QRCodeWebPImageOptions, QRCodeWebPImageRenderer} from '@qrcodesdk/browser/webp';
import type {Component} from 'solid-js';

import {createQRCodeImageComponent} from './create-qrcode-image.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeWebPProps = QRCodeDownloadProps<QRCodeWebPImageOptions>;

export const QRCodeWebP: Component<QRCodeWebPProps> =
  /* @__PURE__ */ createQRCodeImageComponent(QRCodeWebPImageRenderer);
