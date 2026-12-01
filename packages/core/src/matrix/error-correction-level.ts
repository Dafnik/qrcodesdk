import {throwInvalid} from '../options';
import type {QRCodeErrorCorrectionLevel} from '../types';

/** Every error-correction level, in the order of increasing recovery capacity. */
export const ERROR_CORRECTION_LEVELS = [
  'L',
  'M',
  'Q',
  'H',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

/**
 * Returns the index of an `errorCorrectionLevel` option in the levels a symbol supports, `M` when
 * it is unset. Throws `INVALID_OPTIONS` for any other value; `expected` describes the levels.
 */
export function resolveErrorCorrectionLevel(
  level: unknown,
  levels: readonly QRCodeErrorCorrectionLevel[] = ERROR_CORRECTION_LEVELS,
  expected = 'L, M, Q, or H',
): number {
  const index = levels.indexOf((level ?? 'M') as QRCodeErrorCorrectionLevel);
  if (index < 0) throwInvalid('errorCorrectionLevel', expected, level);
  return index;
}
