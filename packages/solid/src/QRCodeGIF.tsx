import type {Component} from 'solid-js';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {QRCodeGIFImageRenderer, type QRCodeGIFImageRendererOptions} from '@qrcodesdk/browser/gif';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeComponentOptions, QRCodeDownloadProps} from './types.js';

export type QRCodeGIFImageOptions = QRCodeComponentOptions<QRCodeGIFImageRendererOptions>;
export type QRCodeGIFProps = QRCodeDownloadProps<QRCodeGIFImageOptions>;

export const QRCodeGIF: Component<QRCodeGIFProps> = /* @__PURE__ */ createQRCodeElementComponent(
  QRCodeGIFImageRenderer,
  QRCodeDownloadImageRenderer,
);
