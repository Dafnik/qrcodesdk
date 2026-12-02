import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser/download';
import {type QRCodeSVGOptions, QRCodeSVGRenderer} from '@qrcodesdk/core';
import {type Component, createMemo} from 'solid-js';

import {createQRCodeState} from './create-qrcode-state.js';
import {onClientMount, createWrapperProps} from './solid-compat.js';
import type {QRCodeDownloadProps} from './types.js';

export type QRCodeSVGProps = QRCodeDownloadProps<QRCodeSVGOptions>;

export const QRCodeSVG: Component<QRCodeSVGProps> = (props) => {
  const attributes = createWrapperProps(props, 'payload', 'options', 'ref');
  const {builder, renderer} = createQRCodeState(props, QRCodeSVGRenderer);
  const svg = createMemo(() => builder().render(renderer()));

  onClientMount(() => {
    props.ref?.({
      download(filename?: string) {
        builder().render(QRCodeDownloadSVGRenderer({renderer: renderer(), filename}));
      },
    });
  });

  return <div {...attributes()} innerHTML={svg()} />;
};
