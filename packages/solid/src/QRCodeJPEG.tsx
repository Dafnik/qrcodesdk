import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {
  QRCodeJPEGImageRenderer,
  type QRCodeJPEGImageRendererOptions,
} from '@qrcodesdk/browser/jpeg';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeComponentOptions, QRCodeDownloadProps} from './types.js';

export type QRCodeJPEGImageOptions = QRCodeComponentOptions<QRCodeJPEGImageRendererOptions>;
export type QRCodeJPEGProps = QRCodeDownloadProps<QRCodeJPEGImageOptions>;

export const QRCodeJPEG: Component<QRCodeJPEGProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeJPEGImageRenderer,
  QRCodeDownloadImageRenderer,
);
