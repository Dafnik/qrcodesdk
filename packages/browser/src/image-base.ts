import type {QRCodeMatrix, QRCodeRenderer} from '@qrcodesdk/core';
import {QRCodeError} from '@qrcodesdk/core/error';

import {QRCodeCanvasRenderer, type QRCodeCanvasRendererOptions} from './canvas';

export type QRCodeImageAccessibilityOptions = {
  readonly alt?: string;
  readonly ariaLabel?: string;
  readonly title?: string;
};
/** Options shared by the PNG, WebP, GIF, and JPEG image renderers. */
export type QRCodeImageRendererOptions = Omit<QRCodeCanvasRendererOptions, 'accessibility'> & {
  readonly accessibility?: QRCodeImageAccessibilityOptions;
};

/** Creates an image renderer that encodes Canvas output as a data URL. */
export function createImageRenderer(
  options: QRCodeImageRendererOptions | undefined,
  toDataURL: (canvas: HTMLCanvasElement) => string,
): QRCodeRenderer<HTMLImageElement> {
  const alt = options?.accessibility?.alt ?? '';
  const ariaLabel = options?.accessibility?.ariaLabel ?? '';
  const title = options?.accessibility?.title ?? '';
  const canvasRenderer = QRCodeCanvasRenderer({
    style: options?.style,
    centerImage: options?.centerImage,
    accessibility: {ariaLabel, title},
  });

  return (matrix: QRCodeMatrix) => {
    const canvas = canvasRenderer(matrix);
    const image = document.createElement('img');

    try {
      image.src = toDataURL(canvas);
    } catch (error) {
      throw error instanceof QRCodeError
        ? error
        : new QRCodeError(
            'RENDER_FAILED',
            // Browsers refuse to read the pixels of a canvas tainted by a cross-origin image.
            error instanceof DOMException && error.name === 'SecurityError'
              ? 'QR code image rendering requires an origin-clean canvas. Use same-origin or CORS-enabled center images.'
              : 'QR code image rendering failed',
            {cause: error},
          );
    }
    image.width = canvas.width;
    image.height = canvas.height;
    image.alt = alt;
    if (ariaLabel) image.setAttribute('aria-label', ariaLabel);
    if (title) image.title = title;

    return image;
  };
}
