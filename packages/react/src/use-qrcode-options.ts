import {createQRCodeOptionsSplitter} from '@repo/component-options';
import {useState} from 'react';

import type {QRCodeMatrixOptions} from '@qrcodesdk/core';

/**
 * Splits component options into matrix options and renderer options. Each part keeps its identity
 * while it stays equal by value, so new but equal options objects, such as inline literals, do not
 * re-encode the QR code or recreate its renderer.
 */
export function useQRCodeOptions<TOptions extends {readonly matrix?: QRCodeMatrixOptions}>(
  options: TOptions | undefined,
) {
  const [split] = useState(() => createQRCodeOptionsSplitter<TOptions>());
  return split(options);
}
