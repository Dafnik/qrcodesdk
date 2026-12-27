import {mockCanvasRendering} from '@repo/core-testing';
import {fireEvent, render} from '@testing-library/svelte';
import {beforeEach, describe, expect, test, vi} from 'vite-plus/test';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

import * as svelteApi from '../src/lib/index.js';
import ReactiveCenterImage from './ReactiveCenterImage.svelte';
import ReactiveKanji from './ReactiveKanji.svelte';

describe('Svelte QR code component API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockCanvasRendering(vi);
  });

  test('exposes SVG and image download handles', () => {
    const svg = render(svelteApi.QRCodeSVG, {payload: 'HELLO'});
    const image = render(svelteApi.QRCodePNG, {payload: 'HELLO'});

    expect(svg.component.download).toBeTypeOf('function');
    expect(image.component.download).toBeTypeOf('function');
  });

  test('re-exports the payload helpers', () => {
    const payload = svelteApi.wifiPayload({ssid: 'Office', password: 'secret'});
    const {container} = render(svelteApi.QRCodeSVG, {payload});

    expect(payload).toBe('WIFI:T:WPA;S:Office;P:secret;;');
    expect(container.innerHTML).toContain('<svg');
  });

  test('renders a Micro QR code through the matrix options', () => {
    const {container} = render(svelteApi.QRCodeSVG, {
      payload: '12345',
      options: {matrix: {symbol: svelteApi.microQR()}},
    });

    expect(container.innerHTML).toContain('viewBox="0 0 17 17"');
  });

  test('renders an rMQR code through the matrix options', () => {
    const {container} = render(svelteApi.QRCodeSVG, {
      payload: '12345',
      options: {matrix: {symbol: svelteApi.rMQR()}},
    });

    expect(container.innerHTML).toContain('viewBox="0 0 31 15"');
  });

  test('keeps factory images valid inside deep reactive options', async () => {
    const {container, getByRole} = render(ReactiveCenterImage);
    expect(container.querySelector('image')?.getAttribute('href')).toBe('data:image/png;base64,a');
    await fireEvent.click(getByRole('button', {name: 'Change image'}));
    expect(container.querySelector('image')?.getAttribute('href')).toBe('data:image/png;base64,b');
  });

  test('accepts the Kanji table inside deep reactive options', async () => {
    const payload = '東京タワー';
    const markup = (matrix: svelteApi.QRCodeMatrixOptions) =>
      qrcode(payload).options(matrix).render(QRCodeSVGRenderer());
    const enabled = markup({kanji: svelteApi.kanji});
    const disabled = markup({});
    expect(enabled).not.toBe(disabled);

    const {getByRole, getByTestId} = render(ReactiveKanji);
    const expectMarkup = (expected: string) => {
      // The DOM serializes the markup differently, so parse the expected markup too.
      const template = document.createElement('div');
      template.innerHTML = expected;
      for (const id of ['direct', 'svg']) {
        expect(getByTestId(id).querySelector('svg')?.outerHTML).toBe(template.innerHTML);
      }
      expect(getByTestId('png').querySelectorAll('img')).toHaveLength(1);
    };

    expectMarkup(enabled);
    await fireEvent.click(getByRole('button', {name: 'Disable Kanji'}));
    expectMarkup(disabled);
    await fireEvent.click(getByRole('button', {name: 'Enable Kanji'}));
    expectMarkup(enabled);
  });
});
