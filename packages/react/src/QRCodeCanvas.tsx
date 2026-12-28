import {useEffect, useMemo, useRef} from 'react';

import {QRCodeCanvasRenderer, type QRCodeCanvasRendererOptions} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

import type {QRCodeBaseProps, QRCodeComponentOptions} from './types';
import {useQRCodeOptions} from './use-qrcode-options';

export type QRCodeCanvasOptions = QRCodeComponentOptions<QRCodeCanvasRendererOptions>;
export type QRCodeCanvasProps = QRCodeBaseProps<QRCodeCanvasOptions>;

export function QRCodeCanvas({payload, options, ...wrapperProps}: QRCodeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [matrixOptions, rendererOptions] = useQRCodeOptions(options);
  const builder = useMemo(() => qrcode(payload).options(matrixOptions), [payload, matrixOptions]);
  const canvasRenderer = useMemo(() => QRCodeCanvasRenderer(rendererOptions), [rendererOptions]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Cleared first, so a failed render does not leave the previous QR code in place.
    container.replaceChildren();
    container.append(builder.render(canvasRenderer));
  }, [builder, canvasRenderer]);

  return <div {...wrapperProps} ref={containerRef} />;
}
