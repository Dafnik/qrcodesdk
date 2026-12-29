import {invalidPayload, payloadTooLarge, throwInvalid} from '../options';
import type {
  QRCodePayload,
  QRCodeSegment,
  QRCodeSegmenter,
  QRCodeStandardMatrixOptions,
  QRCodeVersion,
} from '../types';
import {resolveErrorCorrectionLevel} from './error-correction-level';
import {getNumberOfAvailableBitsForData} from './get-number-of-available-bits-for-data';
import {type QRCodeKanjiLookup, resolveKanjiLookup, throwMissingKanji} from './kanji';
import {MODES_MAP, MODE_KANJI, MODE_OCTET, isEncodingMode} from './mode';
import {assertPayload} from './payload';
import {encodeSingleSegment, getSegmentsBitLength} from './segments';
import type {
  QRCodeEncodedSegment,
  QRCodeErrorCorrectionLevelValue,
  QRCodeResolvedMatrixOptions,
} from './types';

export function resolveQRCodeMatrixOptions(
  payload: QRCodePayload,
  options: QRCodeStandardMatrixOptions = {},
): QRCodeResolvedMatrixOptions {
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
  if (typeof eci !== 'boolean') throwInvalid('eci', 'a boolean', eci);
  // The internal values of L, M, Q, and H are 1, 0, 3, and 2: each index with its low bit flipped.
  const errorCorrectionLevel = (resolveErrorCorrectionLevel(options.errorCorrectionLevel) ^
    1) as QRCodeErrorCorrectionLevelValue;
  if (options.segmenter !== undefined && typeof options.segmenter !== 'function') {
    throwInvalid('segmenter', 'a function', options.segmenter);
  }
  const kanjiLookup = resolveKanjiLookup(options.kanji);
  if (options.mode === 'kanji' && !kanjiLookup) throwMissingKanji();
  assertPayload(payload, requestedVersion);

  const forced = !options.segmenter || (options.mode !== undefined && options.mode !== 'auto');
  let segments: QRCodeResolvedMatrixOptions['segments'] | undefined = forced
    ? [encodeSingleSegment(payload, options.mode, kanjiLookup)]
    : undefined;
  let version = requestedVersion ?? 1;
  for (; ; version++) {
    // Character count indicator widths change at versions 10 and 27.
    if (!forced && (requestedVersion || version === 1 || version === 10 || version === 27)) {
      segments = createSegments(
        options.segmenter!,
        payload,
        version,
        eci,
        options.kanji,
        kanjiLookup,
      );
    }
    if (segmentsFitVersion(segments!, version, errorCorrectionLevel, eci)) break;
    if (requestedVersion || version === 40) {
      throw payloadTooLarge(requestedVersion ? {version} : undefined);
    }
  }

  return {segments: segments!, version, errorCorrectionLevel, mask, eci};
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

/** Runs a segmenter on the payload, then validates and encodes its segments. */
export function createSegments(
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
  let modes = 0;
  const encoded: QRCodeEncodedSegment[] = [];
  // `for...of` visits holes, which `map` would skip.
  for (const segment of segments as unknown[]) {
    const {mode, payload: segmentText} = (segment ?? {}) as Partial<QRCodeSegment>;
    if (
      typeof segmentText !== 'string' ||
      (segmentText === '' && segments.length > 1) ||
      !isEncodingMode(mode) ||
      // Scanners read Kanji segments after the ECI as UTF-8 and those before it as ISO/IEC 8859-1
      // (ISO/IEC 18004:2015 sections 7.3.2 and 7.4.2.4).
      (eci && (modes |= MODES_MAP[mode]) >= MODE_OCTET + MODE_KANJI) ||
      // UTF-8 encoding would replace each half of a split surrogate pair.
      ((text.charCodeAt(text.length - 1) & 0xfc00) === 0xd800 &&
        (segmentText.charCodeAt(0) & 0xfc00) === 0xdc00)
    ) {
      throw invalidPayload({payload: segmentText, mode});
    }
    if (mode === 'kanji' && !kanjiLookup) throwMissingKanji();
    text += segmentText;
    encoded.push(encodeSingleSegment(segmentText, mode, kanjiLookup));
  }
  if (text !== value) throw invalidPayload({payload});
  return encoded;
}
