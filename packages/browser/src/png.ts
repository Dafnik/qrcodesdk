import type {QRCodeRenderer} from '@qrcodesdk/core';

import {type QRCodeImageRendererOptions, createImageRenderer} from './image-base';

export type QRCodePNGImageRendererOptions = QRCodeImageRendererOptions;

/** Renders an image element backed by a PNG data URL. */
export function QRCodePNGImageRenderer(
  options?: QRCodePNGImageRendererOptions,
): QRCodeRenderer<HTMLImageElement> {
  return createImageRenderer(options, (canvas) => canvas.toDataURL('image/png'));
}

export type {QRCodeImageAccessibilityOptions, QRCodeImageRendererOptions} from './image-base';
