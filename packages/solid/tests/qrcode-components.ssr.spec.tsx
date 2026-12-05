import {isServer, renderToString} from '@solidjs/web';
import {describe, expect, test, vi} from 'vite-plus/test';

import {
  QRCodeCanvas,
  QRCodeGIF,
  QRCodeJPEG,
  type QRCodeMatrixOptions,
  QRCodePNG,
  QRCodeSVG,
  QRCodeWebP,
  kanji,
  microQR,
  rMQR,
} from '../src/index.js';

const options = {style: {moduleSize: 2, quietZone: 1}};

describe('Solid QR code server rendering', () => {
  test('runs with the server build of Solid', () => {
    expect(isServer).toBe(true);
    expect(typeof document).toBe('undefined');
  });

  test('server-renders complete SVG markup', () => {
    const svg = renderToString(() => <QRCodeSVG payload="SSR" options={options} />);

    expect(svg).toMatch(/^<div[^>]*><svg[^>]*>.*<\/svg><\/div>$/s);
    expect(svg).toContain('<path');
    expect(svg).toContain('width="46"');
  });

  test.each([
    ['PNG', QRCodePNG],
    ['WebP', QRCodeWebP],
    ['GIF', QRCodeGIF],
    ['JPEG', QRCodeJPEG],
    ['canvas', QRCodeCanvas],
  ] as const)('server-renders an empty wrapper for %s output', (_name, Component) => {
    const markup = renderToString(() => <Component payload="SSR" options={options} />);

    expect(markup).toMatch(/^<div[^>]*><\/div>$/);
    expect(markup).not.toContain('<img');
    expect(markup).not.toContain('<canvas');
  });

  test('server-renders wrapper attributes without the component props', () => {
    const svg = renderToString(() => (
      <QRCodeSVG payload="SSR" options={options} id="svg" class="qr" data-purpose="share" />
    ));
    const image = renderToString(() => (
      <QRCodePNG payload="SSR" options={options} id="png" class="qr" />
    ));

    for (const markup of [svg, image]) {
      expect(markup).toContain('class="qr"');
      expect(markup).not.toContain('payload');
      expect(markup).not.toContain('options');
    }
    expect(svg).toContain('id="svg"');
    expect(svg).toContain('data-purpose="share"');
    expect(image).toContain('id="png"');
  });

  test('does not pass a download handle on the server', () => {
    const ref = vi.fn();

    renderToString(() => (
      <>
        <QRCodeSVG payload="SSR" ref={ref} />
        <QRCodePNG payload="SSR" ref={ref} />
      </>
    ));

    expect(ref).not.toHaveBeenCalled();
  });

  test('server-renders Kanji, Micro QR, and rMQR symbols', () => {
    const markup = (matrix: QRCodeMatrixOptions) =>
      renderToString(() => <QRCodeSVG payload="12345" options={{matrix}} />);

    expect(markup({symbol: microQR()})).toContain('viewBox="0 0 17 17"');
    expect(markup({symbol: rMQR()})).toContain('viewBox="0 0 31 15"');
    expect(
      renderToString(() => <QRCodeSVG payload="東京タワー" options={{matrix: {kanji}}} />),
    ).toBe(
      renderToString(() => (
        <QRCodeSVG payload="東京タワー" options={{matrix: {mode: 'kanji', kanji}}} />
      )),
    );
  });
});
