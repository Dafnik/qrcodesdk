import {throwInvalid} from '../options';
import type {QRCodeMatrixGenerator} from './types';

/** Returns the callable generator of a `symbol` option. */
export function resolveSymbolGenerator(symbol: unknown): QRCodeMatrixGenerator | undefined {
  if (symbol === undefined) return undefined;
  if (typeof symbol !== 'function') {
    throwInvalid('symbol', 'a symbol such as microQR() from @qrcodesdk/core/micro', symbol);
  }
  return symbol as QRCodeMatrixGenerator;
}
