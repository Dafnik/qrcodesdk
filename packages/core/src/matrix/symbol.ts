import {throwInvalid} from '../options';
import type {QRCodeSymbol} from '../types';
import type {QRCodeMatrixGenerator} from './types';

const generators = new WeakMap<object, QRCodeMatrixGenerator>();

/**
 * Registers the generator of an alternative symbol type, such as Micro QR. The builder calls it
 * instead of the standard generator, so other symbols stay tree-shakeable.
 */
export function createSymbol(generate: QRCodeMatrixGenerator): QRCodeSymbol {
  const symbol = Object.freeze({}) as QRCodeSymbol;
  generators.set(symbol, generate);
  return symbol;
}

/** Returns the generator of a `symbol` option and rejects values not created by `createSymbol`. */
export function resolveSymbolGenerator(symbol: unknown): QRCodeMatrixGenerator | undefined {
  if (symbol === undefined) return undefined;
  const generate =
    typeof symbol === 'object' && symbol !== null ? generators.get(symbol) : undefined;
  if (!generate) {
    throwInvalid(
      'symbol',
      'a symbol from microQR() in @qrcodesdk/core/micro or rMQR() in @qrcodesdk/core/rmqr',
      symbol,
    );
  }
  return generate;
}
