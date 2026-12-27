import {invalidPayload} from '../options';
import type {QRCodeMode, QRCodePayload, QRCodeVersion} from '../types';
import type {QRCodeKanjiLookup} from './kanji';
import {
  ECI_UTF8_BIT_LENGTH,
  MODE_OCTET,
  getCharacterCountBits,
  getPayloadBitLength,
  resolveMode,
  validatePayload,
} from './mode';
import type {QRCodeEncodedSegment, QRCodeSupportedModeIndicator} from './types';

export function createSingleSegment(
  mode: QRCodeSupportedModeIndicator,
  payload: QRCodePayload,
  kanji?: QRCodeKanjiLookup,
): QRCodeEncodedSegment | undefined {
  const encoded = validatePayload(mode, payload, kanji);
  return encoded === undefined ? undefined : {mode, payload: encoded};
}

/**
 * Encodes the payload as one segment in the requested mode, or the detected mode for `auto`.
 * Throws `INVALID_OPTIONS` for an unknown mode and `INVALID_PAYLOAD` when the mode cannot encode the
 * payload. Callers must reject Kanji mode without a lookup first.
 */
export function encodeSingleSegment(
  payload: QRCodePayload,
  mode: QRCodeMode | undefined,
  kanji: QRCodeKanjiLookup | undefined,
): QRCodeEncodedSegment {
  const modeIndicator = resolveMode(payload, mode, kanji);
  const encoded = validatePayload(modeIndicator, payload, kanji);
  if (encoded === undefined) throw invalidPayload({payload, mode});
  return {mode: modeIndicator, payload: encoded};
}

export function getSegmentsBitLength(
  version: QRCodeVersion,
  segments: readonly QRCodeEncodedSegment[],
  eci: boolean,
): number {
  let bitLength = eci && segments.some(({mode}) => mode === MODE_OCTET) ? ECI_UTF8_BIT_LENGTH : 0;
  for (const {mode, payload} of segments) {
    bitLength +=
      4 + getCharacterCountBits(mode, version) + getPayloadBitLength(mode, payload.length);
  }
  return bitLength;
}
