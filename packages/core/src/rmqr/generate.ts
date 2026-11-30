import {augmentECCs} from '../matrix/augment-eccs';
import {getGF256GeneratorPolynomial} from '../matrix/error-correction';
import {toPublicArray} from '../matrix/public-array';
import {resolveSymbolInput} from '../matrix/symbol-segment';
import type {QRCodeEncodedSegment} from '../matrix/types';
import {payloadTooLarge} from '../options';
import type {QRCodeMatrix, QRCodeMatrixOptions, QRCodePayload} from '../types';
import {encodeRMQR, fitsRMQRCharacterCount, getRMQRSegmentBitLength} from './encode';
import {
  applyRMQRMask,
  createRMQRBaseMatrix,
  fillRMQRData,
  fillRMQRFormatInformation,
} from './matrix';
import {
  type QRCodeRMQRLevel,
  type QRCodeRMQRVersionIndex,
  getRMQRBlockCount,
  getRMQRDataCodewords,
  getRMQRTotalCodewords,
} from './tables';

// rMQR error-correction levels in the order of their index.
const RMQR_LEVELS = ['M', 'H'] as const;

/**
 * Generates an rMQR code in the first of the candidate versions that holds the payload. The
 * candidates are in preference order; `requested` names them in `PAYLOAD_TOO_LARGE` errors.
 */
export function generateRMQRMatrix(
  payload: QRCodePayload,
  options: QRCodeMatrixOptions,
  candidates: readonly QRCodeRMQRVersionIndex[],
  requested: string | undefined,
): QRCodeMatrix {
  const input = resolveSymbolInput(payload, options, 'rMQR', RMQR_LEVELS, 'M or H for rMQR codes');
  const segment = input.segment;
  const level = input.level as QRCodeRMQRLevel;

  for (const version of candidates) {
    const dataCodewords = getRMQRDataCodewords(version, level);
    if (
      fitsRMQRCharacterCount(version, segment) &&
      getRMQRSegmentBitLength(version, segment) <= dataCodewords * 8
    ) {
      return assembleRMQRMatrix(version, level, segment, dataCodewords);
    }
  }
  throw payloadTooLarge(requested ? {version: requested} : undefined);
}

function assembleRMQRMatrix(
  version: QRCodeRMQRVersionIndex,
  level: QRCodeRMQRLevel,
  segment: QRCodeEncodedSegment,
  dataCodewords: number,
): QRCodeMatrix {
  const blocks = getRMQRBlockCount(version, level);
  const errorCorrectionCodewords = (getRMQRTotalCodewords(version) - dataCodewords) / blocks;
  const codewords = augmentECCs(
    encodeRMQR(version, segment, dataCodewords),
    blocks,
    getGF256GeneratorPolynomial(errorCorrectionCodewords),
  );

  const {width, height, modules: base, roles, publicRoles} = createRMQRBaseMatrix(version);
  const modules = fillRMQRData(base.slice(), roles, width, height, codewords);
  applyRMQRMask(modules, roles, width, height);
  fillRMQRFormatInformation(modules, width, height, version, level);

  return {width, height, modules: toPublicArray(modules), roles: publicRoles};
}
