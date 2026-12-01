import {invalidPayload, payloadTooLarge, throwInvalid} from '../options';
import type {
  QRCodePayload,
  QRCodeSegment,
  QRCodeSegmenter,
  QRCodeStandardMatrixOptions,
  QRCodeVersion,
} from '../types';
import {ECC_LEVELS_MAP} from './error-correction';
import {ERROR_CORRECTION_LEVELS, resolveErrorCorrectionLevel} from './error-correction-level';
import {getNumberOfAvailableBitsForData} from './get-number-of-available-bits-for-data';
import {type QRCodeKanjiLookup, resolveKanjiLookup, throwMissingKanji} from './kanji';
import {encodeSingleSegment, getSegmentsBitLength} from './segments';
import type {QRCodeErrorCorrectionLevelValue, QRCodeResolvedMatrixOptions} from './types';

export function resolveQRCodeMatrixOptions(
  payload: QRCodePayload,
  options: QRCodeStandardMatrixOptions = {},
): QRCodeResolvedMatrixOptions {
  if (typeof payload === 'number' && (!Number.isSafeInteger(payload) || payload < 0)) {
    throw invalidPayload({payload});
  }
  const {eci = false, mask, version: requestedVersion} = options;
  if (
    requestedVersion !== undefined &&
    !(Number.isInteger(requestedVersion) && requestedVersion >= 1 && requestedVersion <= 40)
  ) {
    throwInvalid('version', 'an integer from 1 to 40', requestedVersion);
  }
  if (mask !== undefined && !(Number.isInteger(mask) && mask >= 0 && mask <= 7)) {
    throwInvalid('mask', 'an integer from 0 to 7', mask);
  }
  const errorCorrectionLevel =
    ECC_LEVELS_MAP[
      ERROR_CORRECTION_LEVELS[resolveErrorCorrectionLevel(options.errorCorrectionLevel)]!
    ];
  if (options.segmenter !== undefined && typeof options.segmenter !== 'function') {
    throwInvalid('segmenter', 'a function', options.segmenter);
  }
  const kanjiLookup = resolveKanjiLookup(options.kanji);
  if (options.mode === 'kanji' && !kanjiLookup) throwMissingKanji();

  let forcedSegments: QRCodeResolvedMatrixOptions['segments'] | undefined;
  if (!options.segmenter || (options.mode !== undefined && options.mode !== 'auto')) {
    forcedSegments = [encodeSingleSegment(payload, options.mode, kanjiLookup)];
  }
  const segmentsFor = (version: QRCodeVersion) =>
    createSegments(options.segmenter!, payload, version, eci, options.kanji, kanjiLookup);

  let resolved: Pick<QRCodeResolvedMatrixOptions, 'segments' | 'version'> | undefined;
  if (requestedVersion !== undefined) {
    const segments = forcedSegments ?? segmentsFor(requestedVersion);
    if (!segmentsFitVersion(segments, requestedVersion, errorCorrectionLevel, eci)) {
      throw payloadTooLarge({version: requestedVersion});
    }
    resolved = {segments, version: requestedVersion};
  } else {
    // Character count indicator widths change at versions 10 and 27.
    let segments = forcedSegments!;
    for (let version = 1 as QRCodeVersion; version <= 40 && !resolved; version++) {
      if (!forcedSegments && (version === 1 || version === 10 || version === 27)) {
        segments = segmentsFor(version);
      }
      if (segmentsFitVersion(segments, version, errorCorrectionLevel, eci)) {
        resolved = {segments, version};
      }
    }
    if (!resolved) throw payloadTooLarge();
  }

  return {...resolved, errorCorrectionLevel, mask, eci};
}

export function segmentsFitVersion(
  segments: QRCodeResolvedMatrixOptions['segments'],
  version: QRCodeVersion,
  errorCorrectionLevel: QRCodeErrorCorrectionLevelValue,
  eci: boolean,
): boolean {
  return (
    getSegmentsBitLength(version, segments, eci) <=
    getNumberOfAvailableBitsForData(version, errorCorrectionLevel)
  );
}

function createSegments(
  segmenter: QRCodeSegmenter,
  payload: QRCodePayload,
  version: QRCodeVersion,
  eci: boolean,
  kanji: QRCodeStandardMatrixOptions['kanji'],
  kanjiLookup: QRCodeKanjiLookup | undefined,
): QRCodeResolvedMatrixOptions['segments'] {
  const segments: unknown = segmenter(payload, kanji ? {version, eci, kanji} : {version, eci});
  if (!Array.isArray(segments) || segments.length === 0) throw invalidPayload({payload});
  const value = String(payload);
  let text = '';
  const encoded = segments.map((segment: unknown) => {
    const {mode, payload: segmentText} = (segment ?? {}) as Partial<QRCodeSegment>;
    if (
      typeof segmentText !== 'string' ||
      (segmentText === '' && segments.length > 1) ||
      (mode !== 'numeric' && mode !== 'alphanumeric' && mode !== 'octet' && mode !== 'kanji') ||
      // UTF-8 encoding would replace each half of a split surrogate pair.
      (isHighSurrogate(text.charCodeAt(text.length - 1)) &&
        isLowSurrogate(segmentText.charCodeAt(0)))
    ) {
      throw invalidPayload({payload: segmentText, mode});
    }
    if (mode === 'kanji' && !kanjiLookup) throwMissingKanji();
    text += segmentText;
    return encodeSingleSegment(segmentText, mode, kanjiLookup);
  });
  if (text !== value) throw invalidPayload({payload});
  return encoded;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}
