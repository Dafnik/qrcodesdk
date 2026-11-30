import {QRCodeError} from './error';

type QRCodeErrorDetails = Readonly<Record<string, unknown>>;

export function throwInvalid(field: string, expected: string, value: unknown): never {
  throw new QRCodeError(
    'INVALID_OPTIONS',
    `QR code ${field} must be ${expected}, received ${String(value)}`,
    {details: {field, value}},
  );
}

/** The `PAYLOAD_TOO_LARGE` error for a payload that no allowed symbol version can hold. */
export function payloadTooLarge(details: QRCodeErrorDetails = {}): QRCodeError {
  return new QRCodeError('PAYLOAD_TOO_LARGE', 'QR code payload is too large', {details});
}

/**
 * The `INVALID_PAYLOAD` error for a payload that cannot be encoded, optionally with the reason. The
 * reason continues the message, so it starts in lowercase.
 */
export function invalidPayload(details: QRCodeErrorDetails, reason?: string): QRCodeError {
  return new QRCodeError(
    'INVALID_PAYLOAD',
    reason ? `QR code payload is invalid: ${reason}` : 'QR code payload is invalid',
    {details},
  );
}
