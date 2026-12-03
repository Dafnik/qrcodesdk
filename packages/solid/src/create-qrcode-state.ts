import {createMemo} from 'solid-js';

import {type QRCodeMatrixOptions, type QRCodeRenderer, qrcode} from '@qrcodesdk/core';
import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

import type {QRCodeBaseProps, QRCodeDownloadHandle, QRCodeDownloadProps} from './types.js';

export function createQRCodeState<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput,
>(
  props: Pick<QRCodeBaseProps<TOptions>, 'payload' | 'options'>,
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<TOutput>,
) {
  const split = createQRCodeOptionsSplitter<TOptions>();
  const options = createMemo(() => split(props.options));
  const matrixOptions = createMemo(() => options()[0]);
  const rendererOptions = createMemo(() => options()[1]);
  const builder = createMemo(() => qrcode(props.payload).options(matrixOptions()));
  const renderer = createMemo(() => createRenderer(rendererOptions()));
  return {builder, renderer};
}

export type QRCodeState<TOutput> = ReturnType<typeof createQRCodeState<never, TOutput>>;

/**
 * Passes a download handle to the `ref` prop. Call it from the wrapper element's `ref`, so the
 * handle arrives while the component renders, and Solid 2 allows the callback to write signals.
 */
export function forwardDownloadHandle<TOutput>(
  ref: QRCodeDownloadProps<unknown>['ref'],
  {builder, renderer}: QRCodeState<TOutput>,
  createDownloadRenderer: (options: {
    renderer: QRCodeRenderer<TOutput>;
    filename?: string;
  }) => QRCodeRenderer<void>,
) {
  const handle: QRCodeDownloadHandle = {
    download(filename) {
      builder().render(createDownloadRenderer({renderer: renderer(), filename}));
    },
  };
  // The compiler turns `ref={variable}` into an assignment callback, and Solid 2 accepts arrays.
  for (const callback of ([ref] as unknown[]).flat(Infinity)) {
    if (typeof callback === 'function') callback(handle);
  }
}
