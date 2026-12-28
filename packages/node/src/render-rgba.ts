import type {QRCodeMatrix, QRCodeVisualStyle} from '@qrcodesdk/core';
import {ɵresolveStoredCenterImage as resolveStoredCenterImage} from '@qrcodesdk/core/internal';
import {
  type ɵRGBAImage as RGBAImage,
  ɵcreateRGBARenderer as createCoreRGBARenderer,
} from '@qrcodesdk/core/internal/raster';

import {type QRCodeRasterCenterImage, centerImages} from './center-image';

/** Options shared by the PNG, WebP, GIF, and JPEG renderers. */
export type QRCodeRasterRendererOptions = {
  readonly style?: QRCodeVisualStyle;
  readonly centerImage?: QRCodeRasterCenterImage;
};

/** Creates a renderer that draws a QR code into RGBA pixels for the raster encoders. */
export function createRGBARenderer(
  options: QRCodeRasterRendererOptions | undefined,
): (matrix: QRCodeMatrix) => RGBAImage {
  return createCoreRGBARenderer(
    options?.style,
    resolveStoredCenterImage(centerImages, options?.centerImage, 'rasterCenterImage'),
  );
}
