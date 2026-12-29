import {resolveKanjiLookup} from './matrix/kanji';
import {
  ECI_UTF8_BIT_LENGTH,
  MODES_MAP,
  getCharacterCountBits,
  isAlphanumericCode,
  isNumericPayload,
} from './matrix/mode';
import type {QRCodeSupportedModeIndicator} from './matrix/types';
import type {QRCodeEncodingMode, QRCodeSegment, QRCodeSegmenter} from './types';
import {getUTF8ByteLength} from './utf8';

export type {
  QRCodeEncodingMode,
  QRCodeSegment,
  QRCodeSegmenter,
  QRCodeSegmenterOptions,
} from './types';

// Mode indexes, in tie-breaking order: 0 numeric, 1 alphanumeric, 2 octet, and 3 Kanji. Each
// index is the bit position of the mode indicator, and the mode names of MODES_MAP are in the same
// order. The indexes are local to the segmenter; elsewhere a mode is identified by its indicator.
const MODE_NAMES = /* @__PURE__ */ Object.keys(MODES_MAP) as QRCodeEncodingMode[];
// State keys are modeIndex * 6 + remainder * 2 + usesUTF8ECI, so 24 slots cover every state.
const STATE_COUNT = 24;

/**
 * Finds the shortest mixed-mode segmentation with a dynamic program over
 * (mode, partial character group, UTF-8 ECI used) states. Kanji segments are
 * only considered when the options contain the Kanji table.
 *
 * With `eci`, a segmentation has octet or Kanji segments, never both, because scanners do not read
 * Kanji segments as Shift JIS in a symbol with a UTF-8 ECI. Each path chooses at the start whether
 * it uses the ECI, and pays for it there.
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
  // Predecessor state key per character and state, or a start state at the first character.
  const previousKeys = new Int8Array(length * STATE_COUNT);
  let previousBitLengths = new Float64Array(STATE_COUNT);
  let previousSegmentCounts = new Int32Array(STATE_COUNT);
  // The start states are negative. Their low bit is usesUTF8ECI, as in the state keys.
  let previousOrder = eci ? [-2, -1] : [-2];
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

    for (let modeIndex = 0; modeIndex < 4; modeIndex++) {
      if (
        modeIndex ? (modeIndex === 1 ? !isAlphanumeric : modeIndex === 3 && !isKanji) : !isNumeric
      ) {
        continue;
      }
      const countBits = getCharacterCountBits(
        (1 << modeIndex) as QRCodeSupportedModeIndicator,
        version,
      );
      // Numeric groups hold 3 characters and alphanumeric groups 2; other modes are not grouped.
      const groupSize = modeIndex > 1 ? 1 : 3 - modeIndex;

      for (const previousKey of previousOrder) {
        const usesUTF8ECI = previousKey & 1;
        // With `eci`, octets (2) need the UTF-8 ECI and Kanji (3) excludes it.
        if (eci && modeIndex > 1 && (modeIndex & 1) === usesUTF8ECI) continue;
        const hasPrevious = previousKey >= 0;
        const previousRemainder = (previousKey % 6) >> 1;
        const appending = hasPrevious && ((previousKey / 6) | 0) === modeIndex;
        // Characters in the current partial group, a new group starting with this one.
        const remainder = groupSize === 1 ? 0 : appending ? (previousRemainder + 1) % groupSize : 1;
        const characterBits =
          modeIndex === 2
            ? octetBits
            : modeIndex === 3
              ? 13
              : (modeIndex ? 6 : 4) - (appending && previousRemainder ? 1 : 0);
        const bitLength =
          (hasPrevious ? previousBitLengths[previousKey]! : usesUTF8ECI * ECI_UTF8_BIT_LENGTH) +
          characterBits +
          (appending ? 0 : 4 + countBits);
        const segmentCount =
          (hasPrevious ? previousSegmentCounts[previousKey]! : 0) + (appending ? 0 : 1);
        const key = modeIndex * 6 + remainder * 2 + usesUTF8ECI;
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
