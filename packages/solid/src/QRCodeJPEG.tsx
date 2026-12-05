import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {type QRCodeJPEGImageOptions, QRCodeJPEGImageRenderer} from '@qrcodesdk/browser/jpeg';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeJPEGProps = QRCodeDownloadProps<QRCodeJPEGImageOptions>;

export const QRCodeJPEG: Component<QRCodeJPEGProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeJPEGImageRenderer,
  QRCodeDownloadImageRenderer,
);
