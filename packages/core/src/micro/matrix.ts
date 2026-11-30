import {BCH_15_5, MICRO_FORMAT_INFORMATION_MASK, augmentBCH} from '../matrix/augment-bch';
import {
  type QRCodeBaseMatrix,
  buildBaseMatrix,
  drawFinder,
  memoizeBaseMatrix,
} from '../matrix/function-patterns';
import {DATA_ROLE, FORMAT_ROLE, TIMING_ROLE} from '../matrix/module-roles';
import type {QRCodeCodewords} from '../matrix/types';
import {type QRCodeMicroMask, type QRCodeMicroVersionNumber, getMicroSize} from './tables';

/**
 * Returns the function patterns and module roles of a Micro QR version: one finder pattern, timing
 * patterns along row 0 and column 0, and the format information area. Callers must copy `modules`
 * before writing to it.
 */
export const createMicroBaseMatrix: (version: QRCodeMicroVersionNumber) => QRCodeBaseMatrix =
  /* @__PURE__ */ memoizeBaseMatrix(buildMicroBaseMatrix);

function buildMicroBaseMatrix(version: QRCodeMicroVersionNumber): QRCodeBaseMatrix {
  const n = getMicroSize(version);
  return buildBaseMatrix(n, n, (set) => {
    // Timing patterns first; the finder pattern and its separator overwrite their start.
    for (let i = 0; i < n; i++) {
      set(i, 0, ~i & 1, TIMING_ROLE);
      set(0, i, ~i & 1, TIMING_ROLE);
    }

    // The finder pattern, with its separator on the right and bottom.
    drawFinder(set, 0, 0, n, n);

    // Format information along row 8 and column 8, written for each symbol later.
    for (let i = 1; i <= 8; i++) {
      set(8, i, 0, FORMAT_ROLE);
      set(i, 8, 0, FORMAT_ROLE);
    }
  });
}

/**
 * Fills the data modules in two-module columns from the right, starting upward at the bottom-right
 * corner. Unlike standard QR codes, no column is skipped. `dataBits` excludes the zero low nibble
 * of a final 4-bit data codeword, so error-correction bits follow the data bits directly.
 */
export function fillMicroData(
  modules: Uint8Array,
  roles: Readonly<Uint8Array>,
  n: number,
  codewords: QRCodeCodewords,
  dataBits: number,
): Uint8Array {
  const skippedBits = ((dataBits + 7) & ~7) - dataBits;
  let k = 0,
    up = true;
  for (let right = n - 1; right > 0; right -= 2, up = !up) {
    for (let step = 0; step < n; step++) {
      const y: number = up ? n - 1 - step : step;
      for (let x = right; x > right - 2; x--) {
        const index = y * n + x;
        if (roles[index] === DATA_ROLE) {
          const bit = k < dataBits ? k : k + skippedBits;
          modules[index] = (codewords[bit >> 3]! >> (~bit & 7)) & 1;
          k++;
        }
      }
    }
  }
  return modules;
}

/**
 * Scores a masked symbol by its dark modules along the right and bottom edges, excluding the timing
 * patterns (ISO/IEC 18004:2015 section 7.8.3.2). Higher is better.
 */
export function evaluateMicroMatrix(modules: Readonly<Uint8Array>, n: number): number {
  let right = 0,
    bottom = 0;
  for (let i = 1; i < n; i++) {
    right += modules[i * n + n - 1]!;
    bottom += modules[(n - 1) * n + i]!;
  }
  return right <= bottom ? right * 16 + bottom : bottom * 16 + right;
}

/**
 * Writes the one copy of the 15 format bits: bit 14 to bit 7 along row 8 from column 1, and bit 6
 * to bit 0 up column 8 from row 7.
 */
export function fillMicroFormatInformation(
  modules: Uint8Array,
  n: number,
  symbolNumber: number,
  mask: QRCodeMicroMask,
): Uint8Array {
  const code = augmentBCH((symbolNumber << 2) | mask, BCH_15_5) ^ MICRO_FORMAT_INFORMATION_MASK;
  for (let i = 1; i <= 8; i++) {
    modules[8 * n + i] = (code >> (15 - i)) & 1;
    if (i < 8) modules[i * n + 8] = (code >> (i - 1)) & 1;
  }
  return modules;
}
