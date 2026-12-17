/** Micro QR code versions, from the 11 × 11 M1 to the 17 × 17 M4. */
export type QRCodeMicroVersion = 'M1' | 'M2' | 'M3' | 'M4';

/** Micro QR code mask patterns. */
export type QRCodeMicroMask = 0 | 1 | 2 | 3;

/** Micro QR versions M1 to M4 as numbers. */
export type QRCodeMicroVersionNumber = 1 | 2 | 3 | 4;

/** Every Micro QR version number, smallest first. */
export const MICRO_VERSION_NUMBERS = [
  1, 2, 3, 4,
] as const satisfies readonly QRCodeMicroVersionNumber[];

/** The version name, such as `M2`. */
export function getMicroVersionName(version: QRCodeMicroVersionNumber): QRCodeMicroVersion {
  return `M${version}`;
}

/** Error-correction level index for Micro QR codes: `0` L, `1` M, `2` Q, and `3` H. */
export type QRCodeMicroLevel = 0 | 1 | 2 | 3;

// Error-correction codewords by symbol number (ISO/IEC 18004:2015 Table 9): M1, M2-L, M2-M, M3-L,
// M3-M, M4-L, M4-M, and M4-Q (Table 13), each offset by 48.
const ERROR_CORRECTION_CODEWORDS = '256688:>';

/**
 * Returns the symbol number of a version and level, or -1 when the version does not support the
 * level. M1 only detects errors and meets no level, so automatic selection skips it, while an
 * explicitly requested M1 accepts level L or M. M2 and M3 support L and M, and M4 also Q.
 */
export function getMicroSymbolNumber(
  version: QRCodeMicroVersionNumber,
  level: QRCodeMicroLevel,
  explicit: boolean,
): number {
  if (version === 1) return explicit && level < 2 ? 0 : -1;
  return level < (version > 3 ? 3 : 2) ? version * 2 - 3 + level : -1;
}

export function getMicroErrorCorrectionCodewords(symbolNumber: number): number {
  return ERROR_CORRECTION_CODEWORDS.charCodeAt(symbolNumber) - 48;
}

/**
 * The data modules: every module except the finder pattern with its separator, the timing patterns,
 * and the format information.
 */
function getMicroDataModules(version: QRCodeMicroVersionNumber): number {
  const n = getMicroSize(version);
  return n * n - 2 * n - 63;
}

/** M1 and M3 end their data with a 4-bit codeword, which counts as a whole codeword here. */
export function getMicroDataCodewords(
  version: QRCodeMicroVersionNumber,
  symbolNumber: number,
): number {
  return ((getMicroDataModules(version) + 7) >> 3) - getMicroErrorCorrectionCodewords(symbolNumber);
}

/** M1 and M3 end their data with a 4-bit codeword, so their data bits are not whole codewords. */
export function getMicroDataBits(version: QRCodeMicroVersionNumber, symbolNumber: number): number {
  return getMicroDataModules(version) - getMicroErrorCorrectionCodewords(symbolNumber) * 8;
}

export function getMicroSize(version: QRCodeMicroVersionNumber): number {
  return version * 2 + 9;
}
