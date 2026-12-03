import {type QRCodeCanvasOptions, QRCodeCanvasRenderer} from '@qrcodesdk/browser/canvas';
import type {Component} from 'solid-js';

import {createQRCodeElementComponent} from './create-qrcode-element.jsx';
import type {QRCodeBaseProps} from './types.js';

export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export const QRCodeCanvas: Component<QRCodeCanvasProps> =
  /* @__PURE__ */ createQRCodeElementComponent(QRCodeCanvasRenderer);
