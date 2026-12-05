import {type QRCodePNGImageOptions, QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodePNGProps = QRCodeDownloadProps<QRCodePNGImageOptions>;

export const QRCodePNG: Component<QRCodePNGProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodePNGImageRenderer,
  QRCodeDownloadImageRenderer,
);
