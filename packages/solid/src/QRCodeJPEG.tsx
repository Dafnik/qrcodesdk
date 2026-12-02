import {type QRCodeJPEGImageOptions, QRCodeJPEGImageRenderer} from '@qrcodesdk/browser/jpeg';
import type {Component} from 'solid-js';

import {createQRCodeImageComponent} from './create-qrcode-image.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeJPEGProps = QRCodeDownloadProps<QRCodeJPEGImageOptions>;

export const QRCodeJPEG: Component<QRCodeJPEGProps> =
  /* @__PURE__ */ createQRCodeImageComponent(QRCodeJPEGImageRenderer);
