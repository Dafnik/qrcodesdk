import {resolveKanjiLookup} from './matrix/kanji';
import {
  ECI_UTF8_BIT_LENGTH,
  MODE_ALPHANUMERIC,
  MODE_KANJI,
  MODE_NUMERIC,
  MODE_OCTET,
  getCharacterCountBits,
  isAlphanumericCode,
  isNumericPayload,
} from './matrix/mode';
import type {QRCodeSegment, QRCodeSegmenter} from './types';
import {getUTF8ByteLength} from './utf8';

export type {
  QRCodeEncodingMode,
  QRCodeSegment,
  QRCodeSegmenter,
  QRCodeSegmenterOptions,
} from './types';

// Mode indexes, in tie-breaking order, with each mode's indicator and name. The indexes are local
// to the segmenter; elsewhere a mode is identified by its indicator.
const NUMERIC = 0;
const ALPHANUMERIC = 1;
const OCTET = 2;
const KANJI = 3;
const MODE_INDICATORS = [MODE_NUMERIC, MODE_ALPHANUMERIC, MODE_OCTET, MODE_KANJI] as const;
const MODE_NAMES = ['numeric', 'alphanumeric', 'octet', 'kanji'] as const;
// Numeric groups hold 3 characters and alphanumeric groups 2; other modes are not grouped.
const GROUP_SIZES = [3, 2, 1, 1] as const;
// State keys are modeIndex * 6 + remainder * 2 + hasUTF8ECI, so 24 slots cover every state.
const STATE_COUNT = 24;

/**
 * Finds the shortest mixed-mode segmentation with a dynamic program over
 * (mode, partial character group, UTF-8 ECI emitted) states. Kanji segments are
 * only considered when the options contain the Kanji table.
 *
 * Numeric and alphanumeric states track the characters in the current group
 * (mod 3 and mod 2). State data lives in fixed-size typed arrays, and each step
 * records the order in which keys first appear, so ties resolve in that order.
 */
export const automaticSegmenter: QRCodeSegmenter = (payload, {version, eci, kanji}) => {
  const kanjiLookup = resolveKanjiLookup(kanji);
  const value = String(payload);
  // Keep numeric and canonical empty payloads out of the mixed-mode optimizer.
  if (isNumericPayload(value)) return [{mode: 'numeric', payload: value}];

  const offsets: number[] = [];
  const codePoints: number[] = [];
  for (let index = 0; index < value.length;) {
    const codePoint = value.codePointAt(index)!;
    offsets.push(index);
    codePoints.push(codePoint);
    index += codePoint > 0xffff ? 2 : 1;
  }
  offsets.push(value.length);

  const length = codePoints.length;
  // Predecessor state key per character and state, or -1 at the first character.
  const previousKeys = new Int8Array(length * STATE_COUNT);
  let previousBitLengths = new Float64Array(STATE_COUNT);
  let previousSegmentCounts = new Int32Array(STATE_COUNT);
  let previousOrder = [-1];
  let bitLengths = new Float64Array(STATE_COUNT);
  let segmentCounts = new Int32Array(STATE_COUNT);

  for (let index = 0; index < length; index++) {
    const codePoint = codePoints[index]!;
    const isNumeric = codePoint >= 48 && codePoint <= 57;
    const isAlphanumeric = isAlphanumericCode(codePoint);
    const octetBits = getUTF8ByteLength(codePoint) * 8;
    const isKanji = !!kanjiLookup && codePoint < 0x10000 && kanjiLookup(codePoint) >= 0;
    const order: number[] = [];
    bitLengths.fill(Infinity);

    for (let modeIndex = NUMERIC; modeIndex <= KANJI; modeIndex++) {
      if (
        modeIndex === NUMERIC
          ? !isNumeric
          : modeIndex === ALPHANUMERIC
            ? !isAlphanumeric
            : modeIndex === KANJI && !isKanji
      ) {
        continue;
      }
      const countBits = getCharacterCountBits(MODE_INDICATORS[modeIndex]!, version);
      const groupSize = GROUP_SIZES[modeIndex]!;

      for (const previousKey of previousOrder) {
        const hasPrevious = previousKey >= 0;
        const previousRemainder = (previousKey % 6) >> 1;
        const previousHasUTF8ECI = hasPrevious && (previousKey & 1) === 1;
        const appending = hasPrevious && ((previousKey / 6) | 0) === modeIndex;
        // Characters in the current partial group, a new group starting with this one.
        const remainder = groupSize === 1 ? 0 : appending ? (previousRemainder + 1) % groupSize : 1;
        const hasUTF8ECI = previousHasUTF8ECI || modeIndex === OCTET;
        const characterBits =
          modeIndex === OCTET
            ? octetBits
            : modeIndex === KANJI
              ? 13
              : (modeIndex === NUMERIC ? 4 : 6) - (appending && previousRemainder ? 1 : 0);
        const bitLength =
          (hasPrevious ? previousBitLengths[previousKey]! : 0) +
          characterBits +
          (appending
            ? 0
            : 4 +
              countBits +
              (eci && modeIndex === OCTET && !previousHasUTF8ECI ? ECI_UTF8_BIT_LENGTH : 0));
        const segmentCount =
          (hasPrevious ? previousSegmentCounts[previousKey]! : 0) + (appending ? 0 : 1);
        const key = modeIndex * 6 + remainder * 2 + +hasUTF8ECI;
        const currentBitLength = bitLengths[key]!;
        if (currentBitLength === Infinity) order.push(key);
        if (
          bitLength < currentBitLength ||
          (bitLength === currentBitLength && segmentCount < segmentCounts[key]!)
        ) {
          bitLengths[key] = bitLength;
          segmentCounts[key] = segmentCount;
          previousKeys[index * STATE_COUNT + key] = previousKey;
        }
      }
    }
    [previousBitLengths, bitLengths] = [bitLengths, previousBitLengths];
    [previousSegmentCounts, segmentCounts] = [segmentCounts, previousSegmentCounts];
    previousOrder = order;
  }

  let key = -1;
  for (const stateKey of previousOrder) {
    if (
      key < 0 ||
      previousBitLengths[stateKey]! < previousBitLengths[key]! ||
      (previousBitLengths[stateKey] === previousBitLengths[key] &&
        previousSegmentCounts[stateKey]! < previousSegmentCounts[key]!)
    ) {
      key = stateKey;
    }
  }

  const result: QRCodeSegment[] = [];
  for (let index = length - 1, segmentEnd = length; index >= 0; index--) {
    const previousKey = previousKeys[index * STATE_COUNT + key]!;
    const modeIndex = (key / 6) | 0;
    if (previousKey < 0 || ((previousKey / 6) | 0) !== modeIndex) {
      result.unshift({
        mode: MODE_NAMES[modeIndex]!,
        payload: value.slice(offsets[index], offsets[segmentEnd]),
      });
      segmentEnd = index;
    }
    key = previousKey;
  }
  return result;
};
