import {type QRCodeCanvasOptions, QRCodeCanvasRenderer} from '@qrcodesdk/browser/canvas';
import type {Component} from 'solid-js';

import {createQRCodeState} from './create-qrcode-state.js';
import {createClientEffect, createWrapperProps} from './solid-compat.js';
import type {QRCodeBaseProps} from './types.js';

export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export const QRCodeCanvas: Component<QRCodeCanvasProps> = (props) => {
  const attributes = createWrapperProps(props, 'payload', 'options');
  const {builder, renderer} = createQRCodeState(props, QRCodeCanvasRenderer);
  let container: HTMLDivElement | undefined;

  createClientEffect(
    () => [builder(), renderer()] as const,
    ([builder, renderer]) => {
      if (!container) return;
      container.replaceChildren();
      container.append(builder.render(renderer));
    },
  );

  return <div {...attributes()} ref={container} />;
};
