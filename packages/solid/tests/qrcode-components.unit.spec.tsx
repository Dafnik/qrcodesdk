import {mockCanvasRendering} from '@repo/core-testing';
import {onSettled} from 'solid-js';
import {afterEach, beforeEach, describe, expect, expectTypeOf, test, vi} from 'vite-plus/test';

import * as solidApi from '../src/index.js';
import {cleanup, mount, renderedElement} from './render.js';

type QRCodeDownloadHandle = solidApi.QRCodeDownloadHandle;
type QRCodeSVGProps = solidApi.QRCodeSVGProps;

const {QRCodeCanvas, QRCodePNG, QRCodeSVG} = solidApi;

describe('Solid QR code component handles', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  afterEach(() => {
    cleanup();
  });

  test('enables Kanji mode through matrix options', () => {
    const markup = (matrix: solidApi.QRCodeMatrixOptions) =>
      mount(() => <QRCodeSVG payload="東京タワー" options={{matrix}} />).innerHTML;

    expect(markup({kanji: solidApi.kanji})).toBe(markup({mode: 'kanji', kanji: solidApi.kanji}));
    expect(markup({kanji: solidApi.kanji})).not.toBe(markup({}));
  });

  test('re-exports the payload helpers', () => {
    const payload = solidApi.wifiPayload({ssid: 'Office', password: 'secret'});

    expect(payload).toBe('WIFI:T:WPA;S:Office;P:secret;;');
    expect(mount(() => <QRCodeSVG payload={payload} />).innerHTML).toContain('<svg');
  });

  test('accepts payload and options props', () => {
    expectTypeOf<QRCodeSVGProps>().toHaveProperty('payload');
    expectTypeOf<QRCodeSVGProps>().toHaveProperty('options');
    expectTypeOf<QRCodeSVGProps>().toHaveProperty('ref');
    expectTypeOf<solidApi.QRCodeCanvasProps>().not.toHaveProperty('ref');
  });

  test('exposes SVG and image download handles', () => {
    // oxlint-disable-next-line no-unassigned-vars -- Solid assigns the variable ref when the component mounts.
    let svgQRCode: QRCodeDownloadHandle | undefined;
    let imageQRCode: QRCodeDownloadHandle | undefined;

    mount(() => (
      <>
        <QRCodeSVG payload="HELLO" ref={svgQRCode} />
        <QRCodePNG payload="HELLO" ref={(handle) => (imageQRCode = handle)} />
      </>
    ));

    expect(svgQRCode).toMatchObject({download: expect.any(Function)});
    expect(imageQRCode).toMatchObject({download: expect.any(Function)});
  });

  test('passes the download handle to every ref callback', () => {
    const first = vi.fn<(handle: QRCodeDownloadHandle) => void>();
    const second = vi.fn<(handle: QRCodeDownloadHandle) => void>();

    mount(() => <QRCodeSVG payload="HELLO" ref={[first, second]} />);

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledWith(first.mock.calls[0]?.[0]);
  });

  test('delivers the download handles before the parent settles', () => {
    const settled: (QRCodeDownloadHandle | undefined)[] = [];

    function Parent() {
      let svgQRCode: QRCodeDownloadHandle | undefined;
      let imageQRCode: QRCodeDownloadHandle | undefined;
      onSettled(() => {
        settled.push(svgQRCode, imageQRCode);
      });

      return (
        <>
          <QRCodeSVG payload="HELLO" ref={(handle) => (svgQRCode = handle)} />
          <QRCodePNG payload="HELLO" ref={(handle) => (imageQRCode = handle)} />
        </>
      );
    }

    mount(() => <Parent />);

    expect(settled).toEqual([{download: expect.any(Function)}, {download: expect.any(Function)}]);
  });

  test('renders browser output into the wrapper after mount', () => {
    const container = mount(() => (
      <>
        <QRCodePNG payload="HELLO" id="image" />
        <QRCodeCanvas payload="HELLO" id="canvas" />
      </>
    ));

    expect(renderedElement(container, '#image').children).toHaveLength(1);
    expect(renderedElement(container, '#image > img')).toBeInstanceOf(HTMLImageElement);
    expect(renderedElement(container, '#canvas > canvas')).toBeInstanceOf(HTMLCanvasElement);
  });

  test('removes browser output when the component is disposed', () => {
    const container = mount(() => <QRCodePNG payload="HELLO" />);
    expect(container.querySelector('img')).not.toBeNull();

    cleanup();

    expect(container.querySelector('img')).toBeNull();
    expect(container.isConnected).toBe(false);
  });

  test('renders a Micro QR code through the matrix options', () => {
    const container = mount(() => (
      <QRCodeSVG payload="12345" options={{matrix: {symbol: solidApi.microQR()}}} />
    ));

    expect(renderedElement(container, 'svg').getAttribute('viewBox')).toBe('0 0 17 17');
  });

  test('renders an rMQR code through the matrix options', () => {
    const container = mount(() => (
      <QRCodeSVG payload="12345" options={{matrix: {symbol: solidApi.rMQR()}}} />
    ));

    expect(renderedElement(container, 'svg').getAttribute('viewBox')).toBe('0 0 31 15');
  });
});
