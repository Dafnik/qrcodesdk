import {
  QRCodeCanvasRenderer,
  QRCodeGIFImageRenderer,
  QRCodeJPEGImageRenderer,
  QRCodePNGImageRenderer,
  QRCodeWebPImageRenderer,
} from '@qrcodesdk/browser';
import {type QRCodeMatrix, QRCodeSVGRenderer, type QRCodeTextStyle, qrcode} from '@qrcodesdk/core';

import {assertPlaygroundKanjiAvailable} from './playground-kanji.ts';
import {
  type PlaygroundOptions,
  type PlaygroundPreparedImage,
  createPlaygroundCanvasOptions,
  createPlaygroundImageOptions,
  createPlaygroundSVGOptions,
  playgroundPreparedImage,
} from './playground-options.ts';

const IMAGE_RENDERERS = {
  png: QRCodePNGImageRenderer,
  webp: QRCodeWebPImageRenderer,
  gif: QRCodeGIFImageRenderer,
  jpeg: QRCodeJPEGImageRenderer,
} as const;

const MAX_PREVIEW_SIDE = 4_096;
const MAX_PREVIEW_PIXELS = 4_194_304;

function checkPreviewSize({width, height}: QRCodeMatrix, style: QRCodeTextStyle | undefined): void {
  // Match the Canvas renderer's defaults when the controls leave these values unset.
  const moduleSize = style?.moduleSize ?? 5;
  const quietZone = style?.quietZone ?? (Math.min(width, height) < 21 ? 2 : 4);
  const outputWidth = (width + 2 * quietZone) * moduleSize;
  const outputHeight = (height + 2 * quietZone) * moduleSize;
  if (
    outputWidth > MAX_PREVIEW_SIDE ||
    outputHeight > MAX_PREVIEW_SIDE ||
    outputWidth * outputHeight > MAX_PREVIEW_PIXELS
  ) {
    throw new Error(
      'This QR code exceeds the browser preview limit of 4,096 pixels per side and 4,194,304 pixels in total. Reduce module size or quiet zone.',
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
      checkPreviewSize(previewMatrix, rendererOptions.style);
      const createRenderer =
        options.output === 'canvas' ? QRCodeCanvasRenderer : IMAGE_RENDERERS[options.output];
      createRenderer(rendererOptions)(previewMatrix);
    }

    return undefined;
  } catch (e) {
    return e;
  }
}
