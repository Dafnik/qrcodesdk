import type {Component} from 'solid-js';

import {QRCodeCanvasRenderer, type QRCodeCanvasRendererOptions} from '@qrcodesdk/browser/canvas';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeBaseProps, QRCodeComponentOptions} from './types.js';

export type QRCodeCanvasOptions = QRCodeComponentOptions<QRCodeCanvasRendererOptions>;
export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export const QRCodeCanvas: Component<QRCodeCanvasProps> =
  /* @__PURE__ */ createQRCodeElementComponent(QRCodeCanvasRenderer);
