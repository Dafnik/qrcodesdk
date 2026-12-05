import {forwardRef, useImperativeHandle, useMemo} from 'react';

import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
import {type QRCodeSVGOptions, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

import type {QRCodeBaseProps, QRCodeDownloadHandle} from './types';
import {useQRCodeOptions} from './use-qrcode-options';

export type QRCodeSVGProps = QRCodeBaseProps<QRCodeSVGOptions>;

export const QRCodeSVG = /* @__PURE__ */ forwardRef<QRCodeDownloadHandle, QRCodeSVGProps>(
  function QRCodeSVG({payload, options, ...wrapperProps}, ref) {
    const [matrixOptions, rendererOptions] = useQRCodeOptions(options);
    const builder = useMemo(() => qrcode(payload).options(matrixOptions), [payload, matrixOptions]);
    const svgRenderer = useMemo(() => QRCodeSVGRenderer(rendererOptions), [rendererOptions]);
    const svg = useMemo(() => builder.render(svgRenderer), [builder, svgRenderer]);

    useImperativeHandle(
      ref,
      () => ({
        download(filename?: string) {
          if (typeof document === 'undefined') return;

          builder.render(QRCodeDownloadSVGRenderer({renderer: svgRenderer, filename}));
        },
      }),
      [builder, svgRenderer],
    );

    return <div {...wrapperProps} dangerouslySetInnerHTML={{__html: svg}} />;
  },
);
