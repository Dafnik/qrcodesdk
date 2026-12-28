import {invalidPayload, payloadTooLarge} from '../options';
import type {QRCodePayload} from '../types';
import {UNPAIRED_SURROGATE_REGEXP} from '../utf8';

/**
 * The most characters that any symbol holds: digits in version 40 at level L. Every other mode
 * needs more bits per character.
 */
export const MAX_PAYLOAD_LENGTH = 7_089;

/**
 * Validates a payload before it is segmented or encoded, so untyped values such as `undefined` do
 * not end up as text in the symbol, and oversized payloads fail without being processed.
 * `requestedVersion` is the pinned version that `PAYLOAD_TOO_LARGE` errors report.
 */
export function assertPayload(
  payload: unknown,
  requestedVersion?: number | string,
): asserts payload is QRCodePayload {
  if (typeof payload === 'number') {
    if (!Number.isSafeInteger(payload) || payload < 0) {
      throw invalidPayload({payload}, 'expected a non-negative safe integer');
    }
    return;
  }
  if (typeof payload !== 'string') {
    throw invalidPayload({payload}, 'expected a string or a number');
  }
  if (payload.length > MAX_PAYLOAD_LENGTH) {
    throw payloadTooLarge(requestedVersion === undefined ? undefined : {version: requestedVersion});
  }
  // UTF-8 encoding would silently replace it with U+FFFD.
  if (UNPAIRED_SURROGATE_REGEXP.test(payload)) {
    throw invalidPayload({payload}, 'unpaired UTF-16 surrogate');
  }
}
