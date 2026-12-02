import {createMemo} from 'solid-js';

import {type QRCodeMatrixOptions, type QRCodeRenderer, qrcode} from '@qrcodesdk/core';
import {ɵcreateQRCodeOptionsSplitter as createQRCodeOptionsSplitter} from '@qrcodesdk/core/internal';

import type {QRCodeBaseProps} from './types.js';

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
