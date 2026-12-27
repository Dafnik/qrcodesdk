// @vitest-environment node
import {render} from 'svelte/server';
import {describe, expect, test} from 'vite-plus/test';

import type {QRCodeCanvasOptions, QRCodePNGImageOptions} from '@qrcodesdk/browser';
import type {QRCodeSVGOptions} from '@qrcodesdk/core';

import {QRCodeCanvas, QRCodeJPEG, QRCodePNG, QRCodeSVG} from '../src/lib/index.js';

const svgOptions: QRCodeSVGOptions = {style: {moduleSize: 2, quietZone: 1}};
const imageOptions: QRCodePNGImageOptions = {style: {moduleSize: 2, quietZone: 1}};
const canvasOptions: QRCodeCanvasOptions = {style: {moduleSize: 2, quietZone: 1}};

describe('Svelte QR code server rendering', () => {
  test('renders SVG but no browser elements during SSR', () => {
    const svg = render(QRCodeSVG, {props: {payload: 'HELLO', options: svgOptions, id: 'ssr'}});
    const image = render(QRCodePNG, {props: {payload: 'HELLO', options: imageOptions}});
    const jpeg = render(QRCodeJPEG, {props: {payload: 'HELLO', options: imageOptions}});
    const canvas = render(QRCodeCanvas, {props: {payload: 'HELLO', options: canvasOptions}});

    expect(svg.body).toContain('<svg');
    expect(svg.body).toContain('id="ssr"');
    expect(image.body).not.toContain('<img');
    expect(jpeg.body).not.toContain('<img');
    expect(canvas.body).not.toContain('<canvas');
  });

  test('throws SVG errors during SSR and leaves browser output to the client', () => {
    const options = {style: {moduleSize: -1}};

    expect(() => render(QRCodeSVG, {props: {payload: 'HELLO', options}}).body).toThrow(
      expect.objectContaining({code: 'INVALID_OPTIONS'}),
    );
    expect(render(QRCodePNG, {props: {payload: 'HELLO', options}}).body).not.toContain('<img');
  });
});
