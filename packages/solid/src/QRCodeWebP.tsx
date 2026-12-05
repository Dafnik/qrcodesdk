import {type QRCodeWebPImageOptions, QRCodeWebPImageRenderer} from '@qrcodesdk/browser/webp';
import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeWebPProps = QRCodeDownloadProps<QRCodeWebPImageOptions>;

export const QRCodeWebP: Component<QRCodeWebPProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeWebPImageRenderer,
  QRCodeDownloadImageRenderer,
);
