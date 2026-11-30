import type {QRCodeMask} from '../types';
import {BCH_15_5, FORMAT_INFORMATION_MASK, augmentBCH} from './augment-bch';
import type {QRCodeErrorCorrectionLevelValue} from './types';

/**
 * Puts the format information into the matrix.
 */
export function fillFormatInformationInMatrix(
  modules: Uint8Array,
  n: number,
  ecclevel: QRCodeErrorCorrectionLevelValue,
  mask: QRCodeMask,
): Uint8Array {
  const code = augmentBCH((ecclevel << 3) | mask, BCH_15_5) ^ FORMAT_INFORMATION_MASK;

  for (let i = 0; i < 15; i++) {
    const bit = (code >> i) & 1;
    // Column 8, top to bottom, and row 8, right to left.
    modules[(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i) * n + 8] = bit;
    modules[8 * n + (i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i)] = bit;
  }
  return modules;
}
