import {throwInvalid} from '../options';
import type {QRCodeMatrixGenerator} from './types';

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
