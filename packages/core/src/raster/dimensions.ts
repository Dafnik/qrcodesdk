import {QRCodeError} from '../error';

/** Throws unless the image is 1 to `max` pixels wide and high, which the format can store. */
export function assertRasterDimensions(
  format: string,
  width: number,
  height: number,
  max: number,
): void {
  if (!isDimension(width, max) || !isDimension(height, max)) {
    throw new QRCodeError(
      'RENDER_FAILED',
      `${format} output must be 1 to ${max} pixels wide and high, received ${width} x ${height}`,
    );
  }
}

function isDimension(value: number, max: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= max;
}
