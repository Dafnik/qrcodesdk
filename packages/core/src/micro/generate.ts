import {applyMaskToMatrix} from '../matrix/apply-mask-to-matrix';
import {calculateECC} from '../matrix/calculate-ecc';
import {getGF256GeneratorPolynomial} from '../matrix/error-correction';
import {ERROR_CORRECTION_LEVELS} from '../matrix/error-correction-level';
import {generateQRCodeMatrix} from '../matrix/generate-qrcode-matrix';
import {toPublicArray} from '../matrix/public-array';
import {resolveSymbolInput} from '../matrix/symbol-segment';
import type {QRCodeEncodedSegment} from '../matrix/types';
import {payloadTooLarge, throwInvalid} from '../options';
import type {QRCodeMask, QRCodeMatrix, QRCodeMatrixOptions, QRCodePayload} from '../types';
import {encodeMicro, getMicroSegmentBitLength, supportsMicroMode} from './encode';
import {
  createMicroBaseMatrix,
  evaluateMicroMatrix,
  fillMicroData,
  fillMicroFormatInformation,
} from './matrix';
import {
  MICRO_VERSION_NUMBERS,
  type QRCodeMicroLevel,
  type QRCodeMicroMask,
  type QRCodeMicroVersionNumber,
  getMicroDataBits,
  getMicroErrorCorrectionCodewords,
  getMicroSymbolNumber,
  getMicroVersionName,
} from './tables';

// Micro QR masks 0-3 are the standard QR masks 1, 4, 6, and 7 (ISO/IEC 18004:2015 Table 10).
const STANDARD_MASKS = [1, 4, 6, 7] as const satisfies readonly QRCodeMask[];
const MICRO_MASKS = [0, 1, 2, 3] as const satisfies readonly QRCodeMicroMask[];

/**
 * Generates the smallest Micro QR code that holds the payload, or the requested version. Falls back
 * to a standard QR code when allowed and no Micro QR code can hold the payload at the level.
 */
export function generateMicroQRCodeMatrix(
  payload: QRCodePayload,
  options: QRCodeMatrixOptions,
  requestedVersion: QRCodeMicroVersionNumber | undefined,
  requestedMask: QRCodeMicroMask | undefined,
  fallback: boolean,
): QRCodeMatrix {
  const {segment, level} = resolveSymbolInput(
    payload,
    options,
    'Micro QR',
    ERROR_CORRECTION_LEVELS,
    'L, M, Q, or H',
  );

  let supportsLevel = false;
  for (const version of requestedVersion ? [requestedVersion] : MICRO_VERSION_NUMBERS) {
    const symbolNumber = getMicroSymbolNumber(
      version,
      level as QRCodeMicroLevel,
      requestedVersion !== undefined,
    );
    if (symbolNumber < 0) continue;
    supportsLevel = true;
    const dataBits = getMicroDataBits(version, symbolNumber);
    if (
      supportsMicroMode(version, segment.mode) &&
      getMicroSegmentBitLength(version, segment) <= dataBits
    ) {
      return assembleMicroQRCodeMatrix(version, symbolNumber, segment, dataBits, requestedMask);
    }
  }

  const {mode, errorCorrectionLevel, kanji} = options;
  if (fallback) return generateQRCodeMatrix(payload, {mode, errorCorrectionLevel, kanji});
  if (!supportsLevel) {
    throwInvalid(
      'errorCorrectionLevel',
      requestedVersion
        ? `a level supported by Micro QR version ${getMicroVersionName(requestedVersion)}`
        : 'L, M, or Q for Micro QR codes',
      errorCorrectionLevel ?? 'M',
    );
  }
  throw payloadTooLarge(
    requestedVersion ? {version: getMicroVersionName(requestedVersion)} : undefined,
  );
}

function assembleMicroQRCodeMatrix(
  version: QRCodeMicroVersionNumber,
  symbolNumber: number,
  segment: QRCodeEncodedSegment,
  dataBits: number,
  requestedMask: QRCodeMicroMask | undefined,
): QRCodeMatrix {
  const dataCodewords = encodeMicro(version, segment, dataBits);
  const codewords = dataCodewords.concat(
    calculateECC(
      dataCodewords,
      getGF256GeneratorPolynomial(getMicroErrorCorrectionCodewords(symbolNumber)),
    ),
  );

  const {width: size, modules: base, roles, publicRoles} = createMicroBaseMatrix(version);
  const unmasked = fillMicroData(base.slice(), roles, size, codewords, dataBits);
  let bestModules = unmasked;
  let bestMask: QRCodeMicroMask = requestedMask ?? 0;
  if (requestedMask !== undefined) {
    applyMaskToMatrix(bestModules, roles, size, STANDARD_MASKS[requestedMask]);
  } else {
    let bestScore = -1;
    for (const mask of MICRO_MASKS) {
      const candidate = applyMaskToMatrix(unmasked.slice(), roles, size, STANDARD_MASKS[mask]);
      const score = evaluateMicroMatrix(candidate, size);
      if (score > bestScore) {
        bestScore = score;
        bestModules = candidate;
        bestMask = mask;
      }
    }
  }
  fillMicroFormatInformation(bestModules, size, symbolNumber, bestMask);

  return {width: size, height: size, modules: toPublicArray(bestModules), roles: publicRoles};
}
