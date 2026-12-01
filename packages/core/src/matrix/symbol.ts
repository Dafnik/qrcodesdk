import {throwInvalid} from '../options';
import type {QRCodeSymbol} from '../types';
import type {QRCodeMatrixGenerator} from './types';

/**
 * Wraps an alternative generator as an opaque symbol option. The symbol carries its generator
 * across installations of core, and unused generators stay tree-shakeable.
 */
export function createSymbol(generate: QRCodeMatrixGenerator): QRCodeSymbol {
  return generate as unknown as QRCodeSymbol;
}

/** Returns the callable generator of a `symbol` option. */
export function resolveSymbolGenerator(symbol: unknown): QRCodeMatrixGenerator | undefined {
  if (symbol === undefined) return undefined;
  if (typeof symbol !== 'function') {
    throwInvalid(
      'symbol',
      'a symbol from microQR() in @qrcodesdk/core/micro or rMQR() in @qrcodesdk/core/rmqr',
      symbol,
    );
  }
  return symbol as QRCodeMatrixGenerator;
}
