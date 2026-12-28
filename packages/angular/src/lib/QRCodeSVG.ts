import {Component, effect} from '@angular/core';

import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
import {
  type QRCodeRenderer,
  QRCodeSVGRenderer,
  type QRCodeSVGRendererOptions,
} from '@qrcodesdk/core';

import {QRCodeBase} from './qrcode-base';
import type {QRCodeComponentOptions, QRCodeDownloadHandle} from './types';

export type QRCodeSVGOptions = QRCodeComponentOptions<QRCodeSVGRendererOptions>;

@Component({
  selector: 'qrcode-svg',
  template: '',
})
export class QRCodeSVG
  extends QRCodeBase<QRCodeSVGOptions, string>
  implements QRCodeDownloadHandle
{
  constructor() {
    super();
    effect(() => {
      const host = this.host.nativeElement;
      // Cleared first, so a failed render does not leave the previous QR code in place.
      this.domRenderer.setProperty(host, 'innerHTML', '');
      this.domRenderer.setProperty(
        host,
        'innerHTML',
        this.qrcodeBuilder().render(this.outputRenderer()),
      );
    });
  }

  protected override createRenderer(
    options: QRCodeSVGRendererOptions | undefined,
  ): QRCodeRenderer<string> {
    return QRCodeSVGRenderer(options);
  }

  public download(filename?: string): void {
    if (!this.isBrowser) return;

    this.qrcodeBuilder().render(
      QRCodeDownloadSVGRenderer({renderer: this.outputRenderer(), filename}),
    );
  }
}
