import {
  type QRCodeErrorCorrectionLevel,
  type QRCodeKanji,
  type QRCodeMask,
  type QRCodeMatrix,
  type QRCodeMatrixOptions,
  type QRCodeMode,
  type QRCodeSegmenter,
  type QRCodeVersion,
  qrcode,
} from '@qrcodesdk/core';
import {ɵresolveQuietZone} from '@qrcodesdk/core/internal';
import {type QRCodeMicroMask, type QRCodeMicroVersion, microQR} from '@qrcodesdk/core/micro';
import {type QRCodeRMQRHeight, type QRCodeRMQRVersion, rMQR} from '@qrcodesdk/core/rmqr';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';

import {
  DEFAULT_ERROR_CORRECTION_LEVEL,
  ERROR_CORRECTION_LEVELS,
  MICRO_ERROR_CORRECTION_LEVELS,
  RMQR_ERROR_CORRECTION_LEVELS,
  SMALL_MICRO_ERROR_CORRECTION_LEVELS,
} from '../../utils/qrcode-values.ts';
import {playgroundKanjiTable, playgroundUsesKanji} from './playground-kanji.ts';
import type {PlaygroundShape} from './playground-style.ts';

export type PlaygroundSymbol = 'standard' | 'micro' | 'rmqr';

/** The matrix settings that the framework playground, the CLI playground, and the explainer share. */
export interface PlaygroundMatrixInput {
  mode?: QRCodeMode;
  errorCorrectionLevel?: QRCodeErrorCorrectionLevel;
  version?: QRCodeVersion;
  mask?: QRCodeMask;
  eci?: boolean;
  optimizeSegments?: boolean;
  /**
   * Generates a Micro QR code with `microQR()`. The standard `version`, `mask`, `eci`, and
   * `optimizeSegments` values are kept for switching back but not used.
   */
  micro?: boolean;
  microVersion?: QRCodeMicroVersion;
  microMask?: QRCodeMicroMask;
  microFallback?: boolean;
  /** Generates an rMQR code with `rMQR()`. Takes precedence over `micro`. */
  rmqr?: boolean;
  /** An exact rMQR version, or a height whose narrowest fitting width is used. */
  rmqrVersion?: QRCodeRMQRVersion | QRCodeRMQRHeight;
}

interface PlaygroundSharedMatrix {
  readonly mode: QRCodeMode | undefined;
  readonly errorCorrectionLevel: QRCodeErrorCorrectionLevel | undefined;
}

/**
 * The settings that the selected symbol uses. Micro QR and rMQR codes own their version and mask,
 * and support neither ECI nor a segmenter, so the stored standard values are left out.
 */
export type PlaygroundMatrix = PlaygroundSharedMatrix &
  (
    | {
        readonly symbol: 'standard';
        readonly version: QRCodeVersion | undefined;
        readonly mask: QRCodeMask | undefined;
        readonly eci: boolean;
        readonly optimizeSegments: boolean;
      }
    | {
        readonly symbol: 'micro';
        readonly version: QRCodeMicroVersion | undefined;
        readonly mask: QRCodeMicroMask | undefined;
        readonly fallback: boolean;
      }
    | {
        readonly symbol: 'rmqr';
        readonly version: QRCodeRMQRVersion | QRCodeRMQRHeight | undefined;
      }
  );

/** The symbol that the options generate. */
export function playgroundSymbol(
  options: Pick<PlaygroundMatrixInput, 'micro' | 'rmqr'>,
): PlaygroundSymbol {
  return options.rmqr ? 'rmqr' : options.micro ? 'micro' : 'standard';
}

/**
 * The error-correction levels that the options' symbol supports. A Micro QR code with the fallback
 * supports every level, because it becomes a standard QR code when no version has the level.
 */
export function playgroundErrorCorrectionLevels(
  options: Pick<PlaygroundMatrixInput, 'micro' | 'microVersion' | 'microFallback' | 'rmqr'>,
): readonly QRCodeErrorCorrectionLevel[] {
  const matrix = resolvePlaygroundMatrix(options);
  if (matrix.symbol === 'rmqr') return RMQR_ERROR_CORRECTION_LEVELS;
  if (matrix.symbol === 'standard' || matrix.fallback) return ERROR_CORRECTION_LEVELS;
  return matrix.version === undefined || matrix.version === 'M4'
    ? MICRO_ERROR_CORRECTION_LEVELS
    : SMALL_MICRO_ERROR_CORRECTION_LEVELS;
}

/**
 * Replaces an error-correction level that the options' symbol does not support with the next higher
 * supported level, or with the highest one. The stores apply it to every change, so adding a center
 * image, switching the symbol or version, and restoring a URL all end in a supported level.
 */
export function withSupportedErrorCorrectionLevel<T extends PlaygroundMatrixInput>(options: T): T {
  const {errorCorrectionLevel: level} = options;
  const levels = playgroundErrorCorrectionLevels(options);
  // The default level, which core applies when none is set, exists for every symbol.
  if (level === undefined || levels.includes(level)) return options;

  const rank = (candidate: QRCodeErrorCorrectionLevel) =>
    ERROR_CORRECTION_LEVELS.indexOf(candidate);
  const supported = levels.find((candidate) => rank(candidate) > rank(level)) ?? levels.at(-1);
  return {
    ...options,
    errorCorrectionLevel: supported === DEFAULT_ERROR_CORRECTION_LEVEL ? undefined : supported,
  };
}

/** Selects the settings that the options' symbol uses. */
export function resolvePlaygroundMatrix(options: PlaygroundMatrixInput): PlaygroundMatrix {
  const shared = {mode: options.mode, errorCorrectionLevel: options.errorCorrectionLevel};
  switch (playgroundSymbol(options)) {
    case 'rmqr':
      return {...shared, symbol: 'rmqr', version: options.rmqrVersion};
    case 'micro':
      return {
        ...shared,
        symbol: 'micro',
        version: options.microVersion,
        mask: options.microMask,
        fallback: options.microFallback === true,
      };
    case 'standard':
      return {
        ...shared,
        symbol: 'standard',
        version: options.version,
        mask: options.mask,
        eci: options.eci === true,
        optimizeSegments: options.optimizeSegments === true,
      };
  }
}

/**
 * Creates core matrix options. A standard QR code uses `segmenter`, which defaults to the automatic
 * segmenter when segments are optimized.
 */
export function createPlaygroundMatrixOptions(
  matrix: PlaygroundMatrix,
  kanji: QRCodeKanji | undefined,
  segmenter: QRCodeSegmenter | undefined = matrix.symbol === 'standard' && matrix.optimizeSegments
    ? automaticSegmenter
    : undefined,
): QRCodeMatrixOptions {
  const {mode, errorCorrectionLevel} = matrix;
  switch (matrix.symbol) {
    case 'rmqr':
      return {symbol: rMQR({version: matrix.version}), mode, kanji, errorCorrectionLevel};
    case 'micro':
      return {
        symbol: microQR({version: matrix.version, mask: matrix.mask, fallback: matrix.fallback}),
        mode,
        kanji,
        errorCorrectionLevel,
      };
    case 'standard':
      return {
        version: matrix.version,
        mode,
        segmenter,
        kanji,
        errorCorrectionLevel,
        mask: matrix.mask,
        eci: matrix.eci,
      };
  }
}

/** Matrix options for playground or CLI settings, with the Kanji table once it has loaded. */
export function playgroundMatrixOptions(
  options: PlaygroundMatrixInput & {readonly kanji?: boolean},
): QRCodeMatrixOptions {
  return createPlaygroundMatrixOptions(
    resolvePlaygroundMatrix(options),
    playgroundUsesKanji(options) ? playgroundKanjiTable() : undefined,
  );
}

/** The smallest matrix of each symbol, whose size selects the default quiet zone. */
const SMALLEST_SYMBOLS = {
  standard: {width: 21, height: 21},
  micro: {width: 11, height: 11},
  rmqr: {width: 27, height: 7},
} as const satisfies Record<PlaygroundSymbol, Pick<QRCodeMatrix, 'width' | 'height'>>;

/**
 * The symbol that the options generate for their payload: a standard QR code when a Micro QR code
 * falls back to one, and the selected symbol otherwise.
 */
export function generatedPlaygroundSymbol(
  options: PlaygroundMatrixInput & {readonly payload: string; readonly kanji?: boolean},
): PlaygroundSymbol {
  const symbol = playgroundSymbol(options);
  if (symbol !== 'micro' || !options.microFallback) return symbol;
  try {
    const {width} = qrcode(options.payload).options(playgroundMatrixOptions(options)).matrix();
    return width < SMALLEST_SYMBOLS.standard.width ? 'micro' : 'standard';
  } catch {
    // The preview reports the error.
    return 'micro';
  }
}

/** The quiet zone that core renderers use for a symbol when none is set. */
export function defaultSymbolQuietZone(symbol: PlaygroundSymbol): number {
  // The core rule only reads the matrix dimensions.
  return ɵresolveQuietZone(undefined, SMALLEST_SYMBOLS[symbol] as QRCodeMatrix);
}

export interface PlaygroundSymbolPatch {
  micro: boolean;
  rmqr: boolean;
  quietZone?: number;
}

/**
 * Switches between symbols. A quiet zone at the previous symbol's default moves to the new symbol's
 * default, so switching keeps the recommended border.
 */
export function playgroundSymbolPatch(
  current: Pick<PlaygroundMatrixInput, 'micro' | 'rmqr'> & {
    readonly quietZone?: number;
  },
  symbol: PlaygroundSymbol,
  standardQuietZone = defaultSymbolQuietZone('standard'),
): PlaygroundSymbolPatch {
  const quietZone = (candidate: PlaygroundSymbol) =>
    candidate === 'standard' ? standardQuietZone : defaultSymbolQuietZone(candidate);
  const from = quietZone(playgroundSymbol(current));
  const to = quietZone(symbol);
  const patch: PlaygroundSymbolPatch = {micro: symbol === 'micro', rmqr: symbol === 'rmqr'};
  if (current.quietZone === from && from !== to) patch.quietZone = to;
  return patch;
}

/**
 * ZXing cannot reliably locate the single finder pattern of a Micro QR code when its ring has a
 * corner radius of 0.5 or more. Square and diagonal rings scan.
 */
export function isUnreliableMicroFinderRing(shape: PlaygroundShape | undefined): boolean {
  return (
    shape === 'rounded' ||
    shape === 'extra-rounded' ||
    shape === 'diagonal-rounded' ||
    shape === 'circle'
  );
}

/**
 * ZXing cannot reliably locate an rMQR code when its finder ring or the center of its finder
 * sub-pattern, which `alignment()` styles, is not square. Finder centers and sub-pattern rings scan.
 */
export function unreliableRMQRPatterns(options: {
  readonly finderRingShape?: PlaygroundShape;
  readonly alignmentCenterShape?: PlaygroundShape;
}): ('finder ring' | 'alignment center')[] {
  const shaped = (shape: PlaygroundShape | undefined) => shape !== undefined && shape !== 'square';
  return [
    ...(shaped(options.finderRingShape) ? (['finder ring'] as const) : []),
    ...(shaped(options.alignmentCenterShape) ? (['alignment center'] as const) : []),
  ];
}
