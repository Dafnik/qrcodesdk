import {throwInvalidPayload} from './error';

// The rules of `validateText`, combined with `|`. They are bit flags instead of an options object
// because every payload helper validates text, so the shorter calls add up.
/** Accepts the empty string. */
export const ALLOW_EMPTY = 1;
/** Rejects nonempty text without a non-whitespace character. */
export const REQUIRE_CONTENT = 2;
/** Accepts CR and LF. */
export const ALLOW_LINE_BREAKS = 4;

// TAB is permitted in text, and CR and LF where line breaks are. All other C0 controls and DEL are
// rejected.
// eslint-disable-next-line no-control-regex -- Deliberately reject unsupported controls.
const CONTROL_REGEXP = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
// With the `u` flag, a surrogate pair matches as one code point, so this finds only unpaired ones.
const UNPAIRED_SURROGATE_REGEXP = /[\ud800-\udfff]/u;

/**
 * Validates a text field of a payload helper: a string without unsupported control characters or
 * unpaired UTF-16 surrogates, which neither UTF-8 nor percent-encoding can represent.
 */
export function validateText(field: string, value: unknown, rules = 0): asserts value is string {
  if (typeof value !== 'string') throwInvalidPayload(field, value, 'expected text');
  if (value.length === 0) {
    if (!(rules & ALLOW_EMPTY)) {
      throwInvalidPayload(field, value, 'expected nonempty text');
    }
    return;
  }
  if (rules & REQUIRE_CONTENT && !value.trim()) {
    throwInvalidPayload(field, value, 'expected non-whitespace text');
  }
  if (CONTROL_REGEXP.test(value)) {
    throwInvalidPayload(field, value, 'unsupported control character');
  }
  if (!(rules & ALLOW_LINE_BREAKS) && /[\r\n]/.test(value)) {
    throwInvalidPayload(field, value, 'line breaks are not allowed');
  }
  if (UNPAIRED_SURROGATE_REGEXP.test(value)) {
    throwInvalidPayload(field, value, 'unpaired UTF-16 surrogate');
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
