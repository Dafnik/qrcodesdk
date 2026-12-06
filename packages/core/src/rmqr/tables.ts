import {getPayloadBitLength} from '../matrix/mode';
import type {QRCodeSupportedModeIndicator} from '../matrix/types';

/**
 * rMQR tables from ISO/IEC 23941:2022, indexed by the version indicator 0 (R7x43) to 31
 * (R17x139). The values were cross-checked against zint and ZXing-C++, whose rMQR encoders and
 * decoders cite the same tables.
 */

/** Version indicator from 0 (R7x43) to 31 (R17x139). */
// prettier-ignore
export type QRCodeRMQRVersionIndex =
  | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15
  | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30 | 31;

/** Error-correction level index for rMQR codes: `0` M and `1` H. */
export type QRCodeRMQRLevel = 0 | 1;

export const RMQR_VERSION_COUNT = 32;

// Tables 6 and 8: error-correction codewords per block at levels M and H, each offset by 35, and
// the blocks at levels M and H. Blocks of one version and level hold the same number of
// error-correction codewords, and their data codewords differ by at most one.
// cspell:disable
const ERROR_CORRECTION_CODEWORDS =
  '*,/3;,/5;5+/3;3;,193775=5;;93977-19A919399-739AA1?7?=?5;;9=7A?==';
const BLOCKS = '1111111112111122111223112231223411112112231122231122342234522346';
// cspell:enable

/**
 * By version: `[height, width, data codewords at level M, data codewords at level H, character count
 * bits of numeric, alphanumeric, byte, and Kanji mode, ...alignment pattern columns]`.
 *
 * - Table 1 symbol sizes: every height has the widths 43 to 139, and heights 11 and 13 also 27.
 * - Table 1 total codewords: the data modules in whole codewords. Every module is a data module
 *   except the edge timing patterns, the finder pattern with its separator, the finder
 *   sub-pattern, the corner finder sub-patterns, the vertical timing patterns with their
 *   alignment patterns, and the format information.
 * - Table 6 data codewords: the total codewords minus the error-correction codewords of the blocks.
 * - Table 3 character count indicator bits: the fewest bits that count every number of characters
 *   that fits the data codewords of level M after the mode and character count indicators.
 * - Table D.1 center columns of the alignment patterns.
 */
const VERSIONS = /* @__PURE__ */ (() => {
  const versions: number[][] = [];
  for (const height of [7, 9, 11, 13, 15, 17]) {
    for (const [width, ...columns] of [
      [27],
      [43, 21],
      [59, 19, 39],
      [77, 25, 51],
      [99, 23, 49, 75],
      [139, 27, 55, 83, 111],
    ]) {
      if (width! > 27 || height === 11 || height === 13) {
        const index = versions.length;
        const total =
          ((width! - 2) * (height - 2) -
            (height > 7 ? 102 + +(height > 9) : 88) -
            columns.length * (height + 6)) >>
          3;
        const data = [0, 32].map(
          (offset) =>
            total -
            (ERROR_CORRECTION_CODEWORDS.charCodeAt(offset + index) - 35) * +BLOCKS[offset + index]!,
        );
        const countBits = [1, 2, 4, 8].map((mode) => {
          let bits = 1;
          while (
            getPayloadBitLength(mode as QRCodeSupportedModeIndicator, 2 ** bits) <=
            data[0]! * 8 - 3 - bits
          ) {
            bits++;
          }
          return bits;
        });
        versions.push([height, width!, ...data, ...countBits, ...columns]);
      }
    }
  }
  return versions;
})();

export function getRMQRHeight(version: QRCodeRMQRVersionIndex): number {
  return VERSIONS[version]![0]!;
}

export function getRMQRWidth(version: QRCodeRMQRVersionIndex): number {
  return VERSIONS[version]![1]!;
}

/** The version name, such as `R7x43`. */
export function getRMQRVersionName(version: QRCodeRMQRVersionIndex): string {
  return `R${String(getRMQRHeight(version))}x${String(getRMQRWidth(version))}`;
}

export function getRMQRErrorCorrectionCodewords(
  version: QRCodeRMQRVersionIndex,
  level: QRCodeRMQRLevel,
): number {
  return ERROR_CORRECTION_CODEWORDS.charCodeAt(level * 32 + version) - 35;
}

export function getRMQRBlockCount(version: QRCodeRMQRVersionIndex, level: QRCodeRMQRLevel): number {
  return +BLOCKS[level * 32 + version]!;
}

export function getRMQRDataCodewords(
  version: QRCodeRMQRVersionIndex,
  level: QRCodeRMQRLevel,
): number {
  return VERSIONS[version]![2 + level]!;
}

export function getRMQRTotalCodewords(version: QRCodeRMQRVersionIndex): number {
  return (
    getRMQRDataCodewords(version, 0) +
    getRMQRErrorCorrectionCodewords(version, 0) * getRMQRBlockCount(version, 0)
  );
}

export function getRMQRCharacterCountBits(
  version: QRCodeRMQRVersionIndex,
  mode: QRCodeSupportedModeIndicator,
): number {
  return VERSIONS[version]![35 - Math.clz32(mode)]!;
}

export function getRMQRAlignmentColumns(version: QRCodeRMQRVersionIndex): readonly number[] {
  return VERSIONS[version]!.slice(8);
}
