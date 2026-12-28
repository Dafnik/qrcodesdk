import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {QRCodePNGImageRenderer, type QRCodePNGImageRendererOptions} from '@qrcodesdk/browser/png';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeComponentOptions, QRCodeDownloadProps} from './types.js';

export type QRCodePNGImageOptions = QRCodeComponentOptions<QRCodePNGImageRendererOptions>;
export type QRCodePNGProps = QRCodeDownloadProps<QRCodePNGImageOptions>;

export const QRCodePNG: Component<QRCodePNGProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodePNGImageRenderer,
  QRCodeDownloadImageRenderer,
);
