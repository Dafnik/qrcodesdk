import {Component} from '@angular/core';

import {
  QRCodeWebPImageRenderer,
  type QRCodeWebPImageRendererOptions,
} from '@qrcodesdk/browser/webp';
import type {QRCodeRenderer} from '@qrcodesdk/core';

import {QRCodeImageBase} from './qrcode-image-base';
import type {QRCodeComponentOptions} from './types';

export type QRCodeWebPImageOptions = QRCodeComponentOptions<QRCodeWebPImageRendererOptions>;

/** Renders the QR code as an image element backed by a WebP data URL. */
@Component({
  selector: 'qrcode-webp',
  template: '',
})
export class QRCodeWebP extends QRCodeImageBase<QRCodeWebPImageOptions> {
  protected override createRenderer(
    options: QRCodeWebPImageRendererOptions | undefined,
  ): QRCodeRenderer<HTMLImageElement> {
    return QRCodeWebPImageRenderer(options);
  }
}
