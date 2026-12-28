import type {
  AllowedComponentProps,
  ComponentCustomProps,
  ComponentOptionsMixin,
  DefineComponent,
  HTMLAttributes,
  VNodeProps,
} from 'vue';

import type {QRCodeMatrixOptions, QRCodePayload} from '@qrcodesdk/core';

/** The options of a component: the options of its renderer plus the matrix options. */
export type QRCodeComponentOptions<TRendererOptions> = TRendererOptions & {
  readonly matrix?: QRCodeMatrixOptions;
};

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

type OwnPropName = 'payload' | 'options';

/** Fallthrough attributes. Their values stay unchecked, as `class` and `style` in Vue's own types. */
type FallthroughAttributes<TProps> = {[Name in Exclude<keyof TProps, OwnPropName>]?: unknown};

/**
 * The public type of a component. Without it, the published declarations would contain the inferred
 * type, which spells out every type parameter of the installed Vue version. Older versions have
 * fewer parameters, so the component would become `any` there. Use only types that Vue 3.3 exports.
 *
 * `TExposed` declares what `setup()` passes to `expose()`, which TypeScript cannot infer.
 */
export type QRCodeComponent<
  TProps extends QRCodeBaseProps<unknown>,
  TExposed = Record<never, never>,
> = DefineComponent<
  Pick<TProps, OwnPropName>,
  TExposed,
  // Vue's defaults for data, computed, and methods would give the instance every property name.
  Record<never, never>,
  Record<never, never>,
  Record<never, never>,
  ComponentOptionsMixin,
  ComponentOptionsMixin,
  Record<never, never>,
  string,
  VNodeProps & AllowedComponentProps & ComponentCustomProps & FallthroughAttributes<TProps>
>;
