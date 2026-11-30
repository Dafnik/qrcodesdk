import {
  QRCodeCanvasRenderer,
  QRCodeGIFImageRenderer,
  QRCodeJPEGImageRenderer,
  QRCodePNGImageRenderer,
  QRCodeWebPImageRenderer,
} from '@qrcodesdk/browser';
import {type QRCodeMatrix, QRCodeSVGRenderer, type QRCodeTextStyle, qrcode} from '@qrcodesdk/core';
import {ɵresolveQRCodeTextStyle, ɵresolveQuietZone} from '@qrcodesdk/core/internal';

import {assertPlaygroundKanjiAvailable} from './playground-kanji.ts';
import {
  type PlaygroundOptions,
  type PlaygroundPreparedImage,
  playgroundPreparedImage,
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

function checkPreviewSize(matrix: QRCodeMatrix, style: QRCodeTextStyle | undefined): void {
  // Apply the renderers' defaults when the controls leave these values unset.
  const {moduleSize, quietZone: requestedQuietZone} = ɵresolveQRCodeTextStyle(style);
  const quietZone = ɵresolveQuietZone(requestedQuietZone, matrix);
  const {width, height} = matrix;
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
