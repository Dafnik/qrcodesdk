import {Component, type ReactNode} from 'react';

import {
  type QRCodeBuilder,
  QRCodeError,
  type QRCodeErrorCode,
  type QRCodeMatrix,
  QRCodePNG,
  qrcode,
} from '@qrcodesdk/react';

const oversized = 'A'.repeat(8000);

function validate(builder: QRCodeBuilder): QRCodeMatrix | QRCodeErrorCode {
  try {
    return builder.matrix();
  } catch (error) {
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

class ErrorBoundary extends Component<{children: ReactNode}, {error?: unknown}> {
  override state: {error?: unknown} = {};

  static getDerivedStateFromError(error: unknown) {
    return {error};
  }

  override render() {
    const {error} = this.state;
    if (error === undefined) return this.props.children;
    if (error instanceof QRCodeError) return error.code;
    throw error;
  }
}

export function InvalidQRCode() {
  return (
    <>
      <p data-testid="validation-error">{String(validate(qrcode(oversized)))}</p>
      <section data-testid="component-error">
        <ErrorBoundary>
          <QRCodePNG payload={oversized} />
        </ErrorBoundary>
      </section>
    </>
  );
}
