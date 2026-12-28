import {Component} from '@angular/core';

import {QRCodeCanvasRenderer, type QRCodeCanvasRendererOptions} from '@qrcodesdk/browser';
import type {QRCodeRenderer} from '@qrcodesdk/core';

import {QRCodeElementBase} from './qrcode-base';
import type {QRCodeComponentOptions} from './types';

export type QRCodeCanvasOptions = QRCodeComponentOptions<QRCodeCanvasRendererOptions>;

@Component({
  selector: 'qrcode-canvas',
  template: '',
})
export class QRCodeCanvas extends QRCodeElementBase<QRCodeCanvasOptions, HTMLCanvasElement> {
  protected override createRenderer(
    options: QRCodeCanvasRendererOptions | undefined,
  ): QRCodeRenderer<HTMLCanvasElement> {
    return QRCodeCanvasRenderer(options);
  }
}
