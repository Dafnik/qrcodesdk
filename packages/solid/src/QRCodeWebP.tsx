import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {
  QRCodeWebPImageRenderer,
  type QRCodeWebPImageRendererOptions,
} from '@qrcodesdk/browser/webp';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeComponentOptions, QRCodeDownloadProps} from './types.js';

export type QRCodeWebPImageOptions = QRCodeComponentOptions<QRCodeWebPImageRendererOptions>;
export type QRCodeWebPProps = QRCodeDownloadProps<QRCodeWebPImageOptions>;

export const QRCodeWebP: Component<QRCodeWebPProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeWebPImageRenderer,
  QRCodeDownloadImageRenderer,
);
