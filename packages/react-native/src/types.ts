import type {ImageProps, ViewProps} from 'react-native';

import type {QRCodePayload} from '@qrcodesdk/core';

/**
 * Props shared by every component. Other View props apply to the wrapper View.
 *
 * `aria-label` or `accessibilityLabel` names the QR code for screen readers, like
 * `options.accessibility.ariaLabel`. Without a name, the QR code is hidden from them. Explicit
 * accessibility props win over these defaults.
 */
export type QRCodeBaseProps<TOptions> = Omit<ViewProps, 'children'> & {
  payload: QRCodePayload;
  options?: TOptions;
};

export type QRCodeImageProps<TOptions> = QRCodeBaseProps<TOptions> & {
  /** Called when the native image loads successfully. */
  onLoad?: ImageProps['onLoad'];
  /**
   * Called when the native image fails to load or decode the encoded QR code. Invalid payloads and
   * options do not call it: they throw a `QRCodeError` during rendering.
   */
  onError?: ImageProps['onError'];
};

/** Accessibility options of every component. */
export type QRCodeAccessibilityOptions = {
  /**
   * Names the QR code for screen readers. The `aria-label` and `accessibilityLabel` props win over
   * it. Without any name, the QR code is hidden from screen readers. Blank names are ignored.
   */
  readonly ariaLabel?: string;
};

/** Returned through the `ref` of the PNG, WebP, GIF, and JPEG components. */
export type QRCodeImageHandle = {
  /** Returns the encoded image as a base64 `data:` URL. */
  toDataURL(): string;
};
