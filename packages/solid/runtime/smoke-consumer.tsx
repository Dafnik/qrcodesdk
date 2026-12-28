import * as Solid from 'solid-js';
import {createSignal} from 'solid-js';
import {version} from 'solid-js/package.json';

import {
  type QRCodeBuilder,
  QRCodeCanvas,
  type QRCodeDownloadHandle,
  QRCodeError,
  type QRCodeErrorCode,
  QRCodeGIF,
  QRCodeJPEG,
  type QRCodeMatrix,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
  kanji,
  qrcode,
} from '@qrcodesdk/solid';

const options = {style: {moduleSize: 2, quietZone: 1}};
const kanjiOptions = {...options, matrix: {kanji}};
const imageOptions = {
  ...options,
  accessibility: {alt: 'Framework runtime QR code', ariaLabel: 'Framework runtime QR code'},
};

export function SmokeConsumer() {
  const [payload, setPayload] = createSignal('HELLO');
  const [currentOptions, setOptions] = createSignal(options);
  let svg: QRCodeDownloadHandle | undefined;
  let png: QRCodeDownloadHandle | undefined;

  return (
    <main>
      <p data-testid="framework-version">Solid {version}</p>
      <section data-testid="qrcode-svg">
        <QRCodeSVG
          class={payload() === 'HELLO' ? 'initial' : 'updated'}
          data-testid="solid-svg-wrapper"
          payload={payload()}
          options={currentOptions()}
          ref={(handle) => (svg = handle)}
        />
      </section>
      <section data-testid="qrcode-image">
        <QRCodePNG
          data-testid="solid-png-wrapper"
          payload={payload()}
          options={imageOptions}
          ref={(handle) => (png = handle)}
        />
      </section>
      <section data-testid="qrcode-jpeg">
        <QRCodeJPEG payload="HELLO" options={imageOptions} />
      </section>
      <section data-testid="qrcode-gif">
        <QRCodeGIF payload="HELLO" options={imageOptions} />
      </section>
      <section data-testid="qrcode-webp">
        <QRCodeWebP payload="HELLO" options={imageOptions} />
      </section>
      <section data-testid="qrcode-canvas">
        <QRCodeCanvas
          data-testid="solid-canvas-wrapper"
          payload={payload()}
          options={currentOptions()}
        />
      </section>
      <section data-testid="qrcode-kanji-svg">
        <QRCodeSVG payload="東京タワー" options={kanjiOptions} />
      </section>
      <button
        type="button"
        onClick={() => {
          setPayload('UPDATED');
          setOptions({style: {...options.style, moduleSize: 3}});
        }}>
        Update QR codes
      </button>
      <button
        type="button"
        onClick={() => setOptions((previous) => ({style: {...previous.style}}))}>
        Copy QR options
      </button>
      <button type="button" onClick={() => svg?.download('solid.svg')}>
        Download SVG
      </button>
      <button type="button" onClick={() => png?.download('solid.png')}>
        Download PNG
      </button>
    </main>
  );
}

const oversized = 'A'.repeat(8000);

function validate(builder: QRCodeBuilder): QRCodeMatrix | QRCodeErrorCode {
  try {
    return builder.matrix();
  } catch (error) {
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

declare function BoundaryType(props: {
  fallback: (error: unknown) => string;
  children: unknown;
}): ReturnType<typeof QRCodeSVG>;

/** Rendered only in the browser, because a server cannot send a `QRCodeError` instance. */
export function InvalidQRCode() {
  // Solid 2 renamed `ErrorBoundary` to `Errored` and passes the error as an accessor.
  const {ErrorBoundary, Errored} = Solid as unknown as Record<string, typeof BoundaryType>;
  const Boundary = Errored ?? ErrorBoundary!;
  const fallback = (value: unknown) => {
    const error: unknown = typeof value === 'function' ? value() : value;
    if (error instanceof QRCodeError) return error.code;
    throw error;
  };

  return (
    <>
      <p data-testid="validation-error">{String(validate(qrcode(oversized)))}</p>
      <section data-testid="component-error">
        <Boundary fallback={fallback}>
          <QRCodeSVG payload={oversized} />
        </Boundary>
      </section>
    </>
  );
}
