import {throwInvalid} from '../options';
import type {QRCodeErrorCorrectionLevel, QRCodeMatrixOptions, QRCodePayload} from '../types';
import {resolveErrorCorrectionLevel} from './error-correction-level';
import {resolveKanjiLookup, throwMissingKanji} from './kanji';
import {assertPayload} from './payload';
import {encodeSingleSegment} from './segments';
import type {QRCodeEncodedSegment} from './types';

/** The validated matrix options and the single encoded segment of an alternative symbol type. */
export type QRCodeSymbolInput = {
  readonly segment: QRCodeEncodedSegment;
  /** Index of the error-correction level in the levels the symbol supports. */
  readonly level: number;
};

/**
 * Resolves the matrix options of an alternative symbol type, such as Micro QR: rejects the
 * standard-only options, resolves the error-correction level among `levels` (described by
 * `expectedLevels`; both default to every level), and encodes the payload as one segment in the
 * requested or detected mode. `requestedVersion` is the pinned version that errors report.
 */
export function resolveSymbolInput(
  payload: QRCodePayload,
  options: QRCodeMatrixOptions,
  symbolName: string,
  requestedVersion: string | undefined,
  levels?: readonly QRCodeErrorCorrectionLevel[],
  expectedLevels?: string,
): QRCodeSymbolInput {
  const standardOnly = `unset for ${symbolName} codes`;
  if (options.segmenter !== undefined) throwInvalid('segmenter', standardOnly, options.segmenter);
  if (options.version !== undefined) throwInvalid('version', standardOnly, options.version);
  if (options.mask !== undefined) throwInvalid('mask', standardOnly, options.mask);
  if (options.eci !== undefined && options.eci !== false) {
    throwInvalid('eci', standardOnly, options.eci);
  }

  const level = resolveErrorCorrectionLevel(options.errorCorrectionLevel, levels, expectedLevels);

  // Kanji mode needs the Shift JIS table, as for standard QR codes.
  const kanjiLookup = resolveKanjiLookup(options.kanji);
  if (options.mode === 'kanji' && !kanjiLookup) throwMissingKanji();
  assertPayload(payload, requestedVersion);
  return {segment: encodeSingleSegment(payload, options.mode, kanjiLookup), level};
}
