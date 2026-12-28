import {type Component, createMemo} from 'solid-js';

import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser/download';
import {QRCodeSVGRenderer, type QRCodeSVGRendererOptions} from '@qrcodesdk/core';

import {createQRCodeState, forwardDownloadHandle} from './create-qrcode-state.js';
import {omitProps} from './solid-compat.js';
import type {QRCodeComponentOptions, QRCodeDownloadProps} from './types.js';

export type QRCodeSVGOptions = QRCodeComponentOptions<QRCodeSVGRendererOptions>;
export type QRCodeSVGProps = QRCodeDownloadProps<QRCodeSVGOptions>;

export const QRCodeSVG: Component<QRCodeSVGProps> = (props) => {
  const attributes = omitProps(props, 'payload', 'options', 'ref');
  const state = createQRCodeState(props, QRCodeSVGRenderer);
  const svg = createMemo(() => state.builder().render(state.renderer()));

  return (
    <div
      {...attributes()}
      innerHTML={svg()}
      ref={() => forwardDownloadHandle(props.ref, state, QRCodeDownloadSVGRenderer)}
    />
  );
};
