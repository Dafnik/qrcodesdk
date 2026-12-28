import type {
  QRCodeColor,
  QRCodeErrorCorrectionLevel,
  QRCodeMask,
  QRCodeMode,
  QRCodeVersion,
} from '@qrcodesdk/core';
import type {QRCodeMicroMask, QRCodeMicroVersion} from '@qrcodesdk/core/micro';
import type {QRCodeRMQRHeight, QRCodeRMQRVersion} from '@qrcodesdk/core/rmqr';

/**
 * The option values that the docs offer in controls, accept in URLs, and iterate in tools. Every
 * list is checked against the core type it lists, so adding a value to core shows up here.
 */

export const QR_CODE_MODES = [
  'auto',
  'numeric',
  'alphanumeric',
  'octet',
  'kanji',
] as const satisfies readonly QRCodeMode[];

export const ERROR_CORRECTION_LEVELS = [
  'L',
  'M',
  'Q',
  'H',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

/** rMQR codes support only the levels `M` and `H`. */
export const RMQR_ERROR_CORRECTION_LEVELS = [
  'M',
  'H',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

/** Micro QR codes have no level `H`, and only version M4 supports `Q`. */
export const MICRO_ERROR_CORRECTION_LEVELS = [
  'L',
  'M',
  'Q',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

/** The levels core accepts for the Micro QR versions M1 to M3. M1 only detects errors. */
export const SMALL_MICRO_ERROR_CORRECTION_LEVELS = [
  'L',
  'M',
] as const satisfies readonly QRCodeErrorCorrectionLevel[];

/** The level core applies when none is set. */
export const DEFAULT_ERROR_CORRECTION_LEVEL = 'M' satisfies QRCodeErrorCorrectionLevel;

export const QR_CODE_VERSIONS: readonly QRCodeVersion[] = Array.from(
  {length: 40},
  (_, index) => (index + 1) as QRCodeVersion,
);

export const QR_CODE_MASKS = [0, 1, 2, 3, 4, 5, 6, 7] as const satisfies readonly QRCodeMask[];

export const MICRO_VERSIONS = [
  'M1',
  'M2',
  'M3',
  'M4',
] as const satisfies readonly QRCodeMicroVersion[];

export const MICRO_MASKS = [0, 1, 2, 3] as const satisfies readonly QRCodeMicroMask[];

export const RMQR_HEIGHTS = [
  'R7',
  'R9',
  'R11',
  'R13',
  'R15',
  'R17',
] as const satisfies readonly QRCodeRMQRHeight[];

/** rMQR versions by height: only heights 11 and 13 have a width of 27 modules. */
export const RMQR_VERSIONS: readonly QRCodeRMQRVersion[] = RMQR_HEIGHTS.flatMap((height) =>
  [...(height === 'R11' || height === 'R13' ? [27] : []), 43, 59, 77, 99, 139].map(
    (width) => `${height}x${String(width)}` as QRCodeRMQRVersion,
  ),
);

/** Colors that renderers use when none is set. */
export const DEFAULT_FOREGROUND: QRCodeColor = '#000000';
export const DEFAULT_BACKGROUND: QRCodeColor = '#FFFFFF';

const COLOR_PATTERN = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;

/** Whether `value` is one of `values`. */
export function isOneOf<const T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

export function isQRCodeVersion(value: unknown): value is QRCodeVersion {
  return isOneOf(QR_CODE_VERSIONS, value);
}

export function isQRCodeMask(value: unknown): value is QRCodeMask {
  return isOneOf(QR_CODE_MASKS, value);
}

export function isQRCodeMicroMask(value: unknown): value is QRCodeMicroMask {
  return isOneOf(MICRO_MASKS, value);
}

/** Whether `value` is an RGB or RGBA hex color, as core accepts. */
export function isQRCodeColor(value: unknown): value is QRCodeColor {
  return typeof value === 'string' && COLOR_PATTERN.test(value);
}

/** Whether two colors are equal, ignoring case. An RGBA color with full alpha equals its RGB color. */
export function colorsEqual(first: QRCodeColor, second: QRCodeColor | undefined): boolean {
  const opaque = (color: QRCodeColor) => color.toLowerCase().replace(/^(#[0-9a-f]{6})ff$/, '$1');
  return second !== undefined && opaque(first) === opaque(second);
}
