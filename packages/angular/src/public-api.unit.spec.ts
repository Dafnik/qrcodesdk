import {describe, expectTypeOf, test} from 'vitest';

import type {
  QRCodeCanvasRendererOptions,
  QRCodeGIFImageRendererOptions,
  QRCodeJPEGImageRendererOptions,
  QRCodePNGImageRendererOptions,
  QRCodeWebPImageRendererOptions,
} from '@qrcodesdk/browser';
import type {QRCodeMatrixOptions, QRCodeSVGRendererOptions} from '@qrcodesdk/core';

import type {
  QRCodeCanvasOptions,
  QRCodeGIFImageOptions,
  QRCodeJPEGImageOptions,
  QRCodePNGImageOptions,
  QRCodeSVGOptions,
  QRCodeWebPImageOptions,
} from './public-api';

type MatrixProperty = {readonly matrix?: QRCodeMatrixOptions};

describe('public API types', () => {
  test('component options are renderer options plus matrix options', () => {
    expectTypeOf<QRCodeSVGOptions>().toEqualTypeOf<QRCodeSVGRendererOptions & MatrixProperty>();
    expectTypeOf<QRCodePNGImageOptions>().toEqualTypeOf<
      QRCodePNGImageRendererOptions & MatrixProperty
    >();
    expectTypeOf<QRCodeWebPImageOptions>().toEqualTypeOf<
      QRCodeWebPImageRendererOptions & MatrixProperty
    >();
    expectTypeOf<QRCodeGIFImageOptions>().toEqualTypeOf<
      QRCodeGIFImageRendererOptions & MatrixProperty
    >();
    expectTypeOf<QRCodeJPEGImageOptions>().toEqualTypeOf<
      QRCodeJPEGImageRendererOptions & MatrixProperty
    >();
    expectTypeOf<QRCodeCanvasOptions>().toEqualTypeOf<
      QRCodeCanvasRendererOptions & MatrixProperty
    >();
  });
});
