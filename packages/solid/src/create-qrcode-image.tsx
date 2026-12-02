import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import type {QRCodeMatrixOptions, QRCodeRenderer} from '@qrcodesdk/core';
import type {Component} from 'solid-js';

import {createQRCodeState} from './create-qrcode-state.js';
import {createClientEffect, onClientMount, createWrapperProps} from './solid-compat.js';
import type {QRCodeDownloadProps} from './types.js';

// Each image component passes its own renderer so consumers load only the encoders they use.
export function createQRCodeImageComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
>(
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<HTMLImageElement>,
): Component<QRCodeDownloadProps<TOptions>> {
  return (props) => {
    const attributes = createWrapperProps(props, 'payload', 'options', 'ref');
    const {builder, renderer} = createQRCodeState(props, createRenderer);
    let container: HTMLDivElement | undefined;

    createClientEffect(
      () => [builder(), renderer()] as const,
      ([builder, renderer]) => {
        if (!container) return;
        container.replaceChildren();
        container.append(builder.render(renderer));
      },
    );

    onClientMount(() => {
      props.ref?.({
        download(filename?: string) {
          builder().render(QRCodeDownloadImageRenderer({renderer: renderer(), filename}));
        },
      });
    });

    return <div {...attributes()} ref={container} />;
  };
}
