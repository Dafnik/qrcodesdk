import {throwInvalidPayload} from './error';

export type QRCodePhonePayload = {
  number: string;
  extension?: string;
};

/** Serializes an RFC 3966 `tel:` URI. */
export function phonePayload(value: QRCodePhonePayload): string {
  const number = resolvePhoneNumber('number', value.number);
  if (value.extension === undefined) return `tel:${number}`;
  if (typeof value.extension !== 'string' || !/^\d+$/.test(value.extension)) {
    throwInvalidPayload('extension', value.extension, 'phone extensions must contain only digits');
  }
  return `tel:${number};ext=${value.extension}`;
}

/**
 * Validates a phone number made of digits, an optional leading `+`, and `().-` separators.
 * vCard numbers additionally allow ASCII spaces; `tel:`/`sms:` URIs do not.
 */
export function resolvePhoneNumber(field: string, value: unknown, allowSpaces = false): string {
  const pattern = allowSpaces ? /^\+?[0-9 ().-]+$/ : /^\+?[0-9().-]+$/;
  if (typeof value !== 'string' || !pattern.test(value) || !/\d/.test(value)) {
    throwInvalidPayload(
      field,
      value,
      allowSpaces
        ? 'phone numbers require digits, an optional leading +, and phone separators'
        : 'phone numbers may contain digits and RFC 3966 separators',
    );
  }
  return value;
}
