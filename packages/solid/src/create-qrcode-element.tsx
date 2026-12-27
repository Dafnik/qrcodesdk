import type {Component} from 'solid-js';

import type {QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';

import {type QRCodeState, createQRCodeState, forwardDownloadHandle} from './create-qrcode-state.js';
import {createClientEffect, omitProps} from './solid-compat.js';
import type {QRCodeBaseProps, QRCodeDownloadProps} from './types.js';

/**
 * Creates a component that renders a browser element (image or canvas) into its wrapper after
 * mount. Each component passes its own renderer, so consumers load only the encoders they use.
 */
export function createQRCodeElementComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput extends Node,
>(
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<TOutput>,
): Component<QRCodeBaseProps<TOptions>>;
export function createQRCodeElementComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput extends Node,
>(
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<TOutput>,
  createDownloadRenderer: Parameters<typeof forwardDownloadHandle<TOutput>>[2],
): Component<QRCodeDownloadProps<TOptions>>;
export function createQRCodeElementComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
  TOutput extends Node,
>(
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<TOutput>,
  createDownloadRenderer?: Parameters<typeof forwardDownloadHandle<TOutput>>[2],
): Component<QRCodeDownloadProps<TOptions>> {
  return (props) => {
    const attributes = omitProps(props, 'payload', 'options', 'ref');
    const state: QRCodeState<TOutput> = createQRCodeState(props, createRenderer);
    let container: HTMLDivElement | undefined;

    createClientEffect(
      () => [state.builder(), state.renderer()] as const,
      ([builder, renderer]) => {
        if (!container) return;
        // Cleared first, so a failed render does not leave the previous QR code in place.
        container.replaceChildren();
        container.append(builder.render(renderer));
      },
      () => container?.replaceChildren(),
    );

    return (
      <div
        {...attributes()}
        ref={(element) => {
          container = element;
          if (createDownloadRenderer)
            forwardDownloadHandle(props.ref, state, createDownloadRenderer);
        }}
      />
    );
  };
}
