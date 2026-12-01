import type {QRCodeMatrix, QRCodeRenderer} from '@qrcodesdk/core';

import {downloadQRCode, ensureExtension, resolveDownloadOptions} from './download-helper';
import type {QRCodeDownloadRendererOptions} from './types';

// Some browsers start downloads asynchronously and cancel them when the URL is revoked too early.
const REVOKE_DELAY_MS = 40_000;

const IMAGE_EXTENSIONS: Readonly<Record<string, string>> = {
  'image/gif': '.gif',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export type QRCodeDownloadSVGRendererOptions = QRCodeDownloadRendererOptions<string>;

export type QRCodeDownloadImageRendererOptions = QRCodeDownloadRendererOptions<HTMLImageElement>;

/** Downloads the output of an SVG renderer as an `.svg` file. */
export function QRCodeDownloadSVGRenderer(
  options: QRCodeDownloadSVGRendererOptions,
): QRCodeRenderer<void> {
  const {renderer, filename} = resolveDownloadOptions(options);
  return (matrix: QRCodeMatrix) => {
    const svg = renderer(matrix);

    const blob = new Blob([svg], {
      type: 'image/svg+xml;charset=utf-8',
    });

    const url = URL.createObjectURL(blob);

    downloadQRCode(url, ensureExtension(filename, '.svg'));

    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  };
}

/** Downloads the output of a PNG, WebP, GIF, or JPEG image renderer with the matching file extension. */
export function QRCodeDownloadImageRenderer(
  options: QRCodeDownloadImageRendererOptions,
): QRCodeRenderer<void> {
  const {renderer, filename} = resolveDownloadOptions(options);
  return (matrix: QRCodeMatrix) => {
    const image = renderer(matrix);
    const mimeType = /^data:([^;,]+)/u.exec(image.src)?.[1]?.toLowerCase() ?? '';
    const extension = IMAGE_EXTENSIONS[mimeType];

    downloadQRCode(image.src, extension ? ensureExtension(filename, extension) : filename);
  };
}
