import {assembleQRCodeMatrix} from './matrix/assemble-matrix';
import {createQRCodeCodewords} from './matrix/create-qrcode-codewords';
import {ERROR_CORRECTION_LEVELS} from './matrix/error-correction-level';
import {getNumberOfAvailableBitsForData} from './matrix/get-number-of-available-bits-for-data';
import {resolveKanjiLookup} from './matrix/kanji';
import {
  ECI_UTF8_BIT_LENGTH,
  MODE_OCTET,
  MODE_STRUCTURED_APPEND,
  STRUCTURED_APPEND_BIT_LENGTH,
} from './matrix/mode';
import {MAX_PAYLOAD_LENGTH, assertPayload} from './matrix/payload';
import {
  createSegments,
  resolveQRCodeMatrixOptions,
  segmentsFitVersion,
} from './matrix/resolve-matrix-options';
import {encodeSingleSegment} from './matrix/segments';
import type {QRCodeEncodedSegment, QRCodeMatrixGenerator} from './matrix/types';
import {invalidPayload, payloadTooLarge, throwInvalid} from './options';
import {type QRCodePart, divideSegments, getParity} from './structured-append/divide';
import type {
  QRCodePayload,
  QRCodeStandardMatrixOptions,
  QRCodeSymbol,
  QRCodeSymbolMatrixOptions,
  QRCodeVersion,
} from './types';

export type {QRCodeSymbol, QRCodeSymbolMatrixOptions} from './types';

const MAX_SYMBOLS = 16;

/**
 * The matrix options of a structured append sequence, and either the number of codes or their
 * version.
 */
export type QRCodeStructuredAppendOptions = Omit<QRCodeStandardMatrixOptions, 'version'> &
  (
    | {
        /** The number of codes. They have the smallest version that holds the payload. */
        symbols: 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;
        version?: undefined;
      }
    | {
        symbols?: undefined;
        /** The version of every code. As few codes as possible are used, up to 16. */
        version: QRCodeVersion;
      }
  );

/** One code of a structured append sequence. */
export type QRCodeStructuredAppendPart = {
  /** The text of this code. The payloads of all parts, joined in order, are the whole payload. */
  readonly payload: string;
  /** The matrix options that generate this code from its payload. */
  readonly matrix: QRCodeSymbolMatrixOptions;
};

/**
 * Splits a payload across 2 to 16 linked standard QR codes of one version (structured append), and
 * returns them in order. Scanners report each code with its position, and the scanning application
 * joins the texts.
 *
 * A payload with fewer characters than `symbols` gives one code per character. When one code is
 * enough, the only part is a plain QR code.
 */
export function structuredAppend(
  payload: QRCodePayload,
  options: QRCodeStructuredAppendOptions,
): readonly QRCodeStructuredAppendPart[] {
  const {symbols, version: requestedVersion, mode = 'auto', segmenter, kanji} = options;
  if (
    requestedVersion === undefined
      ? !(Number.isInteger(symbols) && symbols! >= 2 && symbols! <= MAX_SYMBOLS)
      : symbols !== undefined
  ) {
    throwInvalid(
      'structuredAppend.symbols',
      requestedVersion === undefined
        ? 'an integer from 2 to 16 when version is unset'
        : 'unset when version is set',
      symbols,
    );
  }
  // Otherwise a Micro QR or rMQR symbol would silently give standard QR codes.
  if (options.symbol !== undefined) throwInvalid('symbol', 'unset', options.symbol);
  const usesSegmenter = segmenter !== undefined && mode === 'auto';
  // An empty payload checks the options without calling the segmenter.
  const {errorCorrectionLevel, eci, mask} = resolveQRCodeMatrixOptions('', {
    ...options,
    mode: usesSegmenter ? 'numeric' : mode,
  });
  assertPayload(payload, requestedVersion, MAX_SYMBOLS * MAX_PAYLOAD_LENGTH);

  const text = String(payload);
  const characters = [...text].length;
  const encodeSegments = (): readonly QRCodeEncodedSegment[] => {
    if (!usesSegmenter) return [encodeSingleSegment(payload, mode, resolveKanjiLookup(kanji))];
    // An ECI also applies to the Kanji segments after it, so scanners would read their Shift JIS
    // bytes as UTF-8. With an ECI, the segmenter therefore gets no Kanji table.
    const table = eci ? undefined : kanji;
    return createSegments(segmenter, payload, version, eci, table, resolveKanjiLookup(table));
  };
  // The ECI applies to the whole sequence, so every code repeats it, even one without octets.
  const hasECI = () => eci && segments.some((segment) => segment.mode === MODE_OCTET);
  const divide = (even: boolean) => {
    const maxBits =
      getNumberOfAvailableBitsForData(version, errorCorrectionLevel) -
      STRUCTURED_APPEND_BIT_LENGTH -
      (hasECI() ? ECI_UTF8_BIT_LENGTH : 0);
    return divideSegments(segments, characters, count, maxBits, version, even);
  };
  const fit = (): QRCodePart[] | undefined => {
    if (count > 1) return divide(false);
    // One code is not a sequence, so it has no header.
    return segmentsFitVersion(segments, version, errorCorrectionLevel, eci)
      ? [{segments, length: text.length}]
      : undefined;
  };

  // Search the version for the requested number of codes, or the number of codes for the version.
  let version = requestedVersion ?? 1;
  let count = Math.max(1, Math.min(symbols ?? 1, characters));
  let segments = encodeSegments();
  let parts = fit();
  while (!parts) {
    if (requestedVersion !== undefined) {
      if (++count > MAX_SYMBOLS) throw payloadTooLarge({version});
    } else {
      if (++version > 40) throw payloadTooLarge();
      // Character count indicator widths change at versions 10 and 27.
      if (usesSegmenter && (version === 10 || version === 27)) segments = encodeSegments();
    }
    parts = fit();
  }

  let header = 0;
  if (count > 1) {
    // The search fills each code, which can leave a single character for the last one.
    parts = divide(true) ?? parts;
    header = (MODE_STRUCTURED_APPEND << 16) | ((count - 1) << 8) | getParity(segments);
  }

  const level = ERROR_CORRECTION_LEVELS[errorCorrectionLevel ^ 1]!;
  const fixed = {errorCorrectionLevel: level, version, mode, segmenter, kanji, mask, eci};
  let offset = 0;
  return parts.map((part, index) => {
    const partPayload = text.slice(offset, (offset += part.length));
    // The symbol is its generator, so it works across installations of core and unused generators
    // stay tree-shakeable.
    const generate: QRCodeMatrixGenerator = (value, matrixOptions) => {
      if (value !== partPayload) {
        throw invalidPayload(
          {payload: value},
          'expected the payload of the structured append part',
        );
      }
      for (const field of Object.keys(fixed) as (keyof typeof fixed)[]) {
        const option = matrixOptions[field];
        if (option !== undefined && option !== fixed[field]) {
          throwInvalid(field, 'unset or the value passed to structuredAppend()', option);
        }
      }
      return assembleQRCodeMatrix(
        version,
        errorCorrectionLevel,
        createQRCodeCodewords({
          segments: part.segments,
          version,
          errorCorrectionLevel,
          mask,
          eci: hasECI(),
          header: header && header | (index << 12),
        }),
        mask,
      );
    };
    return {
      payload: partPayload,
      // The builder defaults to level M, so the level of the sequence has to replace it.
      matrix: {symbol: generate as unknown as QRCodeSymbol, errorCorrectionLevel: level},
    };
  });
}
