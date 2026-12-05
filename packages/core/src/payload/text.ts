import {throwInvalidPayload} from './error';

export type QRCodeTextRules = {
  /** Accepts the empty string. Defaults to `false`. */
  readonly allowEmpty?: boolean;
  /** Rejects nonempty text without a non-whitespace character. Defaults to `false`. */
  readonly requireContent?: boolean;
  /** Accepts CR and LF. Defaults to `false`. */
  readonly allowLineBreaks?: boolean;
};

// TAB is permitted in text, and CR and LF where line breaks are. All other C0 controls and DEL are
// rejected.
// oxlint-disable-next-line no-control-regex -- Deliberately reject unsupported controls.
const CONTROL_REGEXP = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;

/**
 * Validates a text field of a payload helper: a string without unsupported control characters or
 * unpaired UTF-16 surrogates, which neither UTF-8 nor percent-encoding can represent.
 */
export function validateText(
  field: string,
  value: unknown,
  {allowEmpty = false, requireContent = false, allowLineBreaks = false}: QRCodeTextRules = {},
): asserts value is string {
  if (typeof value !== 'string') throwInvalidPayload(field, value, 'expected text');
  if (value.length === 0) {
    if (!allowEmpty) throwInvalidPayload(field, value, 'expected nonempty text');
    return;
  }
  if (requireContent && !value.trim()) {
    throwInvalidPayload(field, value, 'expected non-whitespace text');
  }
  if (CONTROL_REGEXP.test(value)) {
    throwInvalidPayload(field, value, 'unsupported control character');
  }
  if (!allowLineBreaks && /[\r\n]/.test(value)) {
    throwInvalidPayload(field, value, 'line breaks are not allowed');
  }
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 0xd800 || code > 0xdfff) continue;
    const next = value.charCodeAt(index + 1);
    if (code > 0xdbff || !(next >= 0xdc00 && next <= 0xdfff)) {
      throwInvalidPayload(field, value, 'unpaired UTF-16 surrogate');
    }
    index++;
  }
}

/** Validates a nonempty list, or a single value, of nonempty single-line text. */
export function resolveTextList(field: string, value: unknown): readonly string[] {
  const values: unknown = typeof value === 'string' ? [value] : value;
  if (!Array.isArray(values)) throwInvalidPayload(field, value, 'expected text or a list of text');
  if (values.length === 0) throwInvalidPayload(field, value, `${field} must not be empty`);
  for (const item of values) validateText(field, item);
  return values as readonly string[];
}

/** Rejects `null`, primitives, and arrays where a nested payload object is expected. */
export function validateObject(field: string, value: unknown): asserts value is object {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throwInvalidPayload(field, value, 'expected an object');
  }
}
