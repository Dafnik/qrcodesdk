import {payloadTooLarge} from '../options';
import type {QRCodeVersion} from '../types';
import {
  ECI_UTF8_ASSIGNMENT,
  MODE_ECI,
  MODE_OCTET,
  STRUCTURED_APPEND_BIT_LENGTH,
  createBitBuffer,
  encodePayload,
  getCharacterCountBits,
} from './mode';
import type {QRCodeCodewords, QRCodeEncodedSegment} from './types';

/**
 * Returns the code words (sans ECC bits) for given payload segments and options.
 * Requires the payload to be preprocessed by `validatePayload`. Callers select a version that
 * holds the segments; as a safeguard, encoded data longer than the capacity throws
 * `PAYLOAD_TOO_LARGE`.
 *
 * @param {QRCodeVersion} version - The version number of the QR code.
 * @param {readonly QRCodeEncodedSegment[]} segments - The payload segments to encode.
 * @param {number} maxBufferLength - The maximum buffer length.
 * @param {number} header - The structured append header, which precedes every other field.
 * @returns {QRCodeCodewords} The code words for the given payload segments.
 */
export function encode(
  version: QRCodeVersion,
  segments: readonly QRCodeEncodedSegment[],
  maxBufferLength: number,
  eci: boolean,
  header?: number,
): QRCodeCodewords {
  const [buffer, pack, bitLength] = createBitBuffer();
  const capacity = maxBufferLength * 8;

  if (header) pack(header, STRUCTURED_APPEND_BIT_LENGTH);
  let hasWrittenUTF8ECI = false;
  for (const segment of segments) {
    // In a structured append sequence, the ECI follows the header (ISO/IEC 18004:2015 section 8.1).
    if (eci && (header || segment.mode === MODE_OCTET) && !hasWrittenUTF8ECI) {
      pack(MODE_ECI, 4);
      pack(ECI_UTF8_ASSIGNMENT, 8);
      hasWrittenUTF8ECI = true;
    }
    pack(segment.mode, 4);
    pack(segment.payload.length, getCharacterCountBits(segment.mode, version));
    encodePayload(segment.mode, segment.payload, pack);
  }

  const encodedDataBitLength = bitLength();
  if (encodedDataBitLength > capacity) {
    throw payloadTooLarge({version, encodedDataBitLength, capacity});
  }

  // final bits. it is possible that adding terminator causes the buffer
  // to overflow, but then the buffer truncated to the maximum size will
  // be valid as the truncated terminator mode bits and padding is
  // identical in appearance (cf. JIS X 0510:2004 sec 8.4.8).
  pack(0, 4);

  // the padding to fill up the remaining space. we should not add any
  // words when the overflow already occurred.
  for (let pad = 0xec; buffer.length < maxBufferLength; pad ^= 0xec ^ 0x11) buffer.push(pad);
  return buffer.slice(0, maxBufferLength);
}
