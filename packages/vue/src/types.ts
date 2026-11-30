import type {HTMLAttributes} from 'vue';

import type {QRCodePayload} from '@qrcodesdk/core';

export type QRCodeBaseProps<TOptions> = Omit<
  HTMLAttributes,
  'innerHTML' | 'innerText' | 'textContent'
> & {
  payload: QRCodePayload;
  options?: TOptions;
};

export type QRCodeDownloadHandle = {
  download(filename?: string): void;
};
