import {Component, ErrorHandler, VERSION} from '@angular/core';

import {
  type QRCodeBuilder,
  QRCodeCanvas,
  QRCodeError,
  type QRCodeErrorCode,
  QRCodeJPEG,
  type QRCodeMatrix,
  QRCodePNG,
  QRCodeSVG,
  kanji,
  qrcode,
} from '@qrcodesdk/angular';

const oversized = 'A'.repeat(8000);

function validate(builder: QRCodeBuilder): QRCodeMatrix | QRCodeErrorCode {
  try {
    return builder.matrix();
  } catch (error) {
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

/** Shows the first oversized payload error that a component threw in an effect. */
export class QRCodeErrorHandler extends ErrorHandler {
  override handleError(error: unknown) {
    const output = document.querySelector('[data-testid="component-error"]')!;
    if (
      !(error instanceof QRCodeError) ||
      error.code !== 'PAYLOAD_TOO_LARGE' ||
      output.textContent
    ) {
      return super.handleError(error);
    }
    output.textContent = error.code;
  }
}

@Component({
  selector: 'app-root',
  imports: [QRCodeSVG, QRCodePNG, QRCodeJPEG, QRCodeCanvas],
  template: `
    <main>
      <p data-testid="framework-version">Angular {{ frameworkVersion }}</p>
      <section data-testid="qrcode-svg">
        <qrcode-svg [options]="options" payload="HELLO" />
      </section>
      <section data-testid="qrcode-image">
        <qrcode-png [options]="imageOptions" payload="HELLO" />
      </section>
      <section data-testid="qrcode-jpeg">
        <qrcode-jpeg [options]="imageOptions" payload="HELLO" />
      </section>
      <section data-testid="qrcode-canvas">
        <qrcode-canvas [options]="options" payload="HELLO" />
      </section>
      <section data-testid="qrcode-kanji-svg">
        <qrcode-svg [options]="kanjiOptions" payload="東京タワー" />
      </section>
      <p data-testid="validation-error">{{ validationError }}</p>
      <qrcode-svg [payload]="oversized" />
      <p data-testid="component-error"></p>
    </main>
  `,
})
export class App {
  protected readonly frameworkVersion = VERSION.full;
  protected readonly oversized = oversized;
  protected readonly validationError = String(validate(qrcode(oversized)));
  protected readonly options = {style: {moduleSize: 2, quietZone: 1}};
  // Kanji mode fits this payload into version 1; UTF-8 octets would need version 2.
  protected readonly kanjiOptions = {...this.options, matrix: {kanji}};
  protected readonly imageOptions = {
    ...this.options,
    accessibility: {
      alt: 'Framework runtime QR code',
      ariaLabel: 'Framework runtime QR code',
    },
  };
}
