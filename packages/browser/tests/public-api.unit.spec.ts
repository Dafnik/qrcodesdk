import {describe, expect, expectTypeOf, test} from 'vite-plus/test';

import type {QRCodeCenterImageLayout, QRCodeColor} from '@qrcodesdk/core';

import {
  type QRCodeCanvasCenterImage,
  type QRCodeCanvasRendererOptions,
  type QRCodeGIFImageRendererOptions,
  type QRCodeImageRendererOptions,
  type QRCodeJPEGImageRendererOptions,
  canvasCenterImage,
} from '../src';

describe('public API types', () => {
  test('exports the GIF and JPEG renderer options', () => {
    expectTypeOf<QRCodeGIFImageRendererOptions['transparency']>().toEqualTypeOf<
      {readonly threshold?: number} | undefined
    >();
    expectTypeOf<QRCodeJPEGImageRendererOptions['quality']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<QRCodeJPEGImageRendererOptions['transparency']>().toEqualTypeOf<
      {readonly matte?: QRCodeColor} | undefined
    >();
  });

  test('creates center images with an opt-in factory', () => {
    expect(canvasCenterImage).toBeTypeOf('function');
    expectTypeOf(canvasCenterImage).parameters.toEqualTypeOf<
      [source: CanvasImageSource, layout?: QRCodeCenterImageLayout]
    >();
    expectTypeOf<QRCodeCanvasRendererOptions['centerImage']>().toEqualTypeOf<
      QRCodeCanvasCenterImage | undefined
    >();
    expectTypeOf<QRCodeImageRendererOptions['centerImage']>().toEqualTypeOf<
      QRCodeCanvasCenterImage | undefined
    >();
  });
});
