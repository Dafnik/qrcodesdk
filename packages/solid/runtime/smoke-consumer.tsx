import {createSignal} from 'solid-js';
import {version} from 'solid-js/package.json';

import {
  QRCodeCanvas,
  type QRCodeDownloadHandle,
  QRCodeGIF,
  QRCodeJPEG,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
  kanji,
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
