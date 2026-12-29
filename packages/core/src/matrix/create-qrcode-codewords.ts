import {augmentECCs} from './augment-eccs';
import {encode} from './encode';
import {getGF256GeneratorPolynomial} from './error-correction';
import {getNumberOfAvailableBitsForData} from './get-number-of-available-bits-for-data';
import type {QRCodeCodewords, QRCodeResolvedMatrixOptions} from './types';
import {getErrorCorrectionBlockCount, getErrorCorrectionCodewordsPerBlock} from './version-config';

export function createQRCodeCodewords({
  segments,
  errorCorrectionLevel,
  version,
  eci,
  header,
}: QRCodeResolvedMatrixOptions): QRCodeCodewords {
  const dataCodewords = encode(
    version,
    segments,
    getNumberOfAvailableBitsForData(version, errorCorrectionLevel) >> 3,
    eci,
    header,
  );
  return augmentECCs(
    dataCodewords,
    getErrorCorrectionBlockCount(version, errorCorrectionLevel),
    getGF256GeneratorPolynomial(getErrorCorrectionCodewordsPerBlock(version, errorCorrectionLevel)),
  );
}
