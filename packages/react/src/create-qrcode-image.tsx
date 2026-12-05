import {
  type ForwardRefExoticComponent,
  type RefAttributes,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';

import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {type QRCodeMatrixOptions, type QRCodeRenderer, qrcode} from '@qrcodesdk/core';

import type {QRCodeBaseProps, QRCodeDownloadHandle} from './types';
import {useQRCodeOptions} from './use-qrcode-options';

/** Creates an image component for one image format, so each format loads only its own encoder. */
export function createQRCodeImageComponent<
  TOptions extends {readonly matrix?: QRCodeMatrixOptions},
>(
  displayName: string,
  createRenderer: (options?: Omit<TOptions, 'matrix'>) => QRCodeRenderer<HTMLImageElement>,
): ForwardRefExoticComponent<QRCodeBaseProps<TOptions> & RefAttributes<QRCodeDownloadHandle>> {
  const component = forwardRef<QRCodeDownloadHandle, QRCodeBaseProps<TOptions>>(
    function QRCodeImage({payload, options, ...wrapperProps}, ref) {
      const containerRef = useRef<HTMLDivElement>(null);
      const [matrixOptions, rendererOptions] = useQRCodeOptions(options);
      const builder = useMemo(
        () => qrcode(payload).options(matrixOptions),
        [payload, matrixOptions],
      );
      const imageRenderer = useMemo(() => createRenderer(rendererOptions), [rendererOptions]);

      useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        // Cleared first, so a failed render does not leave the previous QR code in place.
        container.replaceChildren();
        container.append(builder.render(imageRenderer));
      }, [builder, imageRenderer]);

      useImperativeHandle(
        ref,
        () => ({
          download(filename?: string) {
            if (typeof document === 'undefined') return;

            builder.render(QRCodeDownloadImageRenderer({renderer: imageRenderer, filename}));
          },
        }),
        [builder, imageRenderer],
      );

      return <div {...wrapperProps} ref={containerRef} />;
    },
  );
  component.displayName = displayName;
  return component;
}
