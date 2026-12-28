import {
  QRCodeCanvasRenderer,
  QRCodeGIFImageRenderer,
  QRCodeJPEGImageRenderer,
  QRCodePNGImageRenderer,
  QRCodeWebPImageRenderer,
} from '@qrcodesdk/browser';
import {type QRCodeMatrix, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

import {assertPlaygroundKanjiAvailable} from './playground-kanji.ts';
import {
  type PlaygroundOptions,
  type PlaygroundPreparedImage,
  playgroundPreparedImage,
  playgroundSize,
} from './playground-options.ts';
import {
  createPlaygroundCanvasOptions,
  createPlaygroundImageOptions,
  createPlaygroundSVGOptions,
} from './playground-renderer-options.ts';

const IMAGE_RENDERERS = {
  png: QRCodePNGImageRenderer,
  webp: QRCodeWebPImageRenderer,
  gif: QRCodeGIFImageRenderer,
  jpeg: QRCodeJPEGImageRenderer,
} as const;

// 4,096² matches the core PNG decoder's pixel budget.
const MAX_PREVIEW_SIDE = 4_096;

function checkPreviewSize({width, height}: QRCodeMatrix, options: PlaygroundOptions): void {
  const {moduleSize, quietZone} = playgroundSize(options);
  const outputWidth = (width + 2 * quietZone) * moduleSize;
  const outputHeight = (height + 2 * quietZone) * moduleSize;
  if (outputWidth > MAX_PREVIEW_SIDE || outputHeight > MAX_PREVIEW_SIDE) {
    throw new Error(
      'This QR code exceeds the browser preview limit of 4,096 pixels per side. Reduce module size or quiet zone.',
    );
  }
}

export function hasQRCodeError(
  options: PlaygroundOptions,
  preparedImage: PlaygroundPreparedImage | undefined = playgroundPreparedImage.get(),
) {
  try {
    assertPlaygroundKanjiAvailable(options);
    if (options.output === 'svg') {
      const {matrix, ...rendererOptions} = createPlaygroundSVGOptions(options, preparedImage);
      qrcode(options.payload).options(matrix).render(QRCodeSVGRenderer(rendererOptions));
    } else {
      const {matrix, ...rendererOptions} =
        options.output === 'canvas'
          ? createPlaygroundCanvasOptions(options, preparedImage)
          : createPlaygroundImageOptions(options, preparedImage);
      const previewMatrix = qrcode(options.payload).options(matrix).matrix();
      const createRenderer =
        options.output === 'canvas' ? QRCodeCanvasRenderer : IMAGE_RENDERERS[options.output];
      // Creating the renderer validates the style, so an invalid size is reported as such.
      const render = createRenderer(rendererOptions);
      checkPreviewSize(previewMatrix, options);
      render(previewMatrix);
    }

    return undefined;
  } catch (e) {
    return e;
  }
}
