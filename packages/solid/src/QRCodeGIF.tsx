import {type QRCodeGIFImageOptions, QRCodeGIFImageRenderer} from '@qrcodesdk/browser/gif';
import type {Component} from 'solid-js';

import {createQRCodeImageComponent} from './create-qrcode-image.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeGIFProps = QRCodeDownloadProps<QRCodeGIFImageOptions>;

export const QRCodeGIF: Component<QRCodeGIFProps> =
  /* @__PURE__ */ createQRCodeImageComponent(QRCodeGIFImageRenderer);
