import {Directive} from '@angular/core';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import type {QRCodeMatrixOptions} from '@qrcodesdk/core';

import {QRCodeElementBase} from './qrcode-base';
import type {QRCodeDownloadHandle} from './types';

/** Shared by the image components, so each format loads only its own encoder. */
@Directive()
export abstract class QRCodeImageBase<TOptions extends {readonly matrix?: QRCodeMatrixOptions}>
  extends QRCodeElementBase<TOptions, HTMLImageElement>
  implements QRCodeDownloadHandle
{
  public download(filename?: string): void {
    if (!this.isBrowser) return;

    this.qrcodeBuilder().render(
      QRCodeDownloadImageRenderer({renderer: this.outputRenderer(), filename}),
    );
  }
}
