import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {type QRCodeGIFImageOptions, QRCodeGIFImageRenderer} from '@qrcodesdk/browser/gif';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeGIFProps = QRCodeDownloadProps<QRCodeGIFImageOptions>;

export const QRCodeGIF: Component<QRCodeGIFProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeGIFImageRenderer,
  QRCodeDownloadImageRenderer,
);
