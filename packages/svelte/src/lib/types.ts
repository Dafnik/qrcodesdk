import type {HTMLAttributes} from 'svelte/elements';

import type {
  QRCodeCanvasRendererOptions,
  QRCodeGIFImageRendererOptions,
  QRCodeJPEGImageRendererOptions,
  QRCodePNGImageRendererOptions,
  QRCodeWebPImageRendererOptions,
} from '@qrcodesdk/browser';
import type {QRCodeMatrixOptions, QRCodePayload, QRCodeSVGRendererOptions} from '@qrcodesdk/core';

/** The options of a component: the options of its renderer plus the matrix options. */
export type QRCodeComponentOptions<TRendererOptions> = TRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

export type QRCodeSVGOptions = QRCodeComponentOptions<QRCodeSVGRendererOptions>;
export type QRCodePNGImageOptions = QRCodeComponentOptions<QRCodePNGImageRendererOptions>;
export type QRCodeWebPImageOptions = QRCodeComponentOptions<QRCodeWebPImageRendererOptions>;
export type QRCodeGIFImageOptions = QRCodeComponentOptions<QRCodeGIFImageRendererOptions>;
export type QRCodeJPEGImageOptions = QRCodeComponentOptions<QRCodeJPEGImageRendererOptions>;
export type QRCodeCanvasOptions = QRCodeComponentOptions<QRCodeCanvasRendererOptions>;

export type QRCodeBaseProps<TOptions> = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  payload: QRCodePayload;
  options?: TOptions;
};

export type QRCodeSVGProps = QRCodeBaseProps<QRCodeSVGOptions>;
export type QRCodePNGProps = QRCodeBaseProps<QRCodePNGImageOptions>;
export type QRCodeWebPProps = QRCodeBaseProps<QRCodeWebPImageOptions>;
export type QRCodeGIFProps = QRCodeBaseProps<QRCodeGIFImageOptions>;
export type QRCodeJPEGProps = QRCodeBaseProps<QRCodeJPEGImageOptions>;
export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export type QRCodeDownloadHandle = {
  download(filename?: string): void;
};
