import type {QRCodeMatrixOptions} from '@qrcodesdk/core';

/** The options of a component: the options of its renderer plus the matrix options. */
export type QRCodeComponentOptions<TRendererOptions> = TRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

/** The download method of the SVG, PNG, WebP, GIF, and JPEG component instances. */
export type QRCodeDownloadHandle = {
  download(filename?: string): void;
};
