import {MODE_KANJI, MODE_OCTET, getPayloadBitLength} from '../matrix/mode';
import {getSegmentsBitLength} from '../matrix/segments';
import type {QRCodeCodewords, QRCodeEncodedSegment} from '../matrix/types';
import type {QRCodeVersion} from '../types';

/** The segments of one part, and the number of UTF-16 code units of the payload they encode. */
export type QRCodePart = {
  readonly segments: readonly QRCodeEncodedSegment[];
  readonly length: number;
};

/**
 * Divides the segments in order into exactly `count` parts of at most `maxBits`. `characters` is the
 * number of Unicode code points in the segments, at least `count`, and a part never ends inside one.
 * With `even`, every part gets the same share of the characters. Otherwise every part gets as many
 * as fit while the later parts still get one each. Returns `undefined` when they do not fit.
 */
export function divideSegments(
  segments: readonly QRCodeEncodedSegment[],
  characters: number,
  count: number,
  maxBits: number,
  version: QRCodeVersion,
  even: boolean,
): QRCodePart[] | undefined {
  const parts: {segments: QRCodeEncodedSegment[]; length: number}[] = [];
  let part: (typeof parts)[number] | undefined;
  let freeBits = 0;
  /** The number of characters that the current part may still take. */
  let quota = 0;

  for (const {mode, payload} of segments) {
    const isOctet = mode === MODE_OCTET;
    // Only read for octet segments.
    const bytes = payload as QRCodeCodewords;
    let start = 0;
    while (start < payload.length) {
      const headerBits = getSegmentsBitLength(version, [{mode, payload: ''}], false);
      let end = start;
      let length = 0;
      while (part && end < payload.length && quota) {
        let next = end + 1;
        // Bytes of the form 10xxxxxx continue a UTF-8 character.
        while (isOctet && (bytes[next]! & 0xc0) === 0x80) next++;
        if (headerBits + getPayloadBitLength(mode, next - start) > freeBits) break;
        // UTF-8 characters of 4 bytes are surrogate pairs in UTF-16.
        length += isOctet && bytes[end]! >= 0xf0 ? 2 : 1;
        end = next;
        characters--;
        quota--;
      }

      if (part && end > start) {
        part.segments.push({mode, payload: payload.slice(start, end)});
        part.length += length;
        freeBits -= headerBits + getPayloadBitLength(mode, end - start);
        start = end;
      } else {
        // An empty part means that not even one character fits.
        const partsLeft = count - parts.length;
        if (!partsLeft || part?.segments.length === 0) return undefined;
        quota = even ? Math.ceil(characters / partsLeft) : characters - partsLeft + 1;
        part = {segments: [], length: 0};
        parts.push(part);
        freeBits = maxBits;
      }
    }
  }
  return parts;
}

/**
 * The parity of a sequence (ISO/IEC 18004:2015 section 8): the XOR of every data byte, where a
 * Kanji character counts as its two Shift JIS bytes.
 */
export function getParity(segments: readonly QRCodeEncodedSegment[]): number {
  let parity = 0;
  for (const {mode, payload} of segments) {
    for (let index = 0; index < payload.length; index++) {
      if (typeof payload === 'string') {
        parity ^= payload.charCodeAt(index);
      } else if (mode === MODE_KANJI) {
        // Undoes the Kanji mode compaction: (first byte offset) * 0xc0 + (second byte - 0x40).
        const first = (payload[index]! / 0xc0) | 0;
        parity ^= first + (first < 0x1f ? 0x81 : 0xc1);
        parity ^= (payload[index]! % 0xc0) + 0x40;
      } else {
        parity ^= payload[index]!;
      }
    }
  }
  return parity;
}
