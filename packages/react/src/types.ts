import type {ComponentPropsWithoutRef} from 'react';

import type {QRCodeMatrixOptions, QRCodePayload} from '@qrcodesdk/core';

/** The options of a component: the options of its renderer plus the matrix options. */
export type QRCodeComponentOptions<TRendererOptions> = TRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

export type QRCodeBaseProps<TOptions> = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'dangerouslySetInnerHTML'
> & {
  payload: QRCodePayload;
  options?: TOptions;
};

export type QRCodeDownloadHandle = {
  download(filename?: string): void;
};
