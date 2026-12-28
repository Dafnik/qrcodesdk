// A hand-written declaration file that the build copies to dist: tsc drops the `@ts-ignore`
// comments below when it emits declarations, and consumers need them for whichever major they lack.
import type {Ref} from 'solid-js';

import type {QRCodeMatrixOptions, QRCodePayload} from '@qrcodesdk/core';

/** The options of a component: the options of its renderer plus the matrix options. */
export type QRCodeComponentOptions<TRendererOptions> = TRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

// Solid 1 owns JSX types in core. Solid 2 moves them to the optional web peer.
// oxlint-disable-next-line typescript/ban-ts-comment -- The module depends on the consumer's installed major.
// @ts-ignore -- Solid 1 does not have this module.
type Solid2DivProps = import('@solidjs/web').JSX.IntrinsicElements['div'];
// oxlint-disable-next-line typescript/ban-ts-comment -- The namespace depends on the consumer's installed major.
// @ts-ignore -- Solid 2 does not export a JSX namespace.
type Solid1DivProps = import('solid-js').JSX.IntrinsicElements['div'];

type DivProps = typeof import('solid-js') extends {omit: unknown} ? Solid2DivProps : Solid1DivProps;

export type QRCodeBaseProps<TOptions> = Omit<
  DivProps,
  'children' | 'innerHTML' | 'innerText' | 'textContent' | 'ref'
> & {
  payload: QRCodePayload;
  options?: TOptions;
};

export type QRCodeDownloadHandle = {
  download(filename?: string): void;
};

export type QRCodeDownloadProps<TOptions> = QRCodeBaseProps<TOptions> & {
  ref?: Ref<QRCodeDownloadHandle>;
};
