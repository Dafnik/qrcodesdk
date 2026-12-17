import {QRCodeError} from '../error';

/** Throws unless the image is 1 to `max` pixels wide and high, which the format can store. */
export function assertRasterDimensions(
  format: string,
  width: number,
  height: number,
  max: number,
): void {
  if (
    ![width, height].every((value) => Number.isSafeInteger(value) && value >= 1 && value <= max)
  ) {
    throw new QRCodeError(
      'RENDER_FAILED',
      `${format} output must be 1 to ${max} pixels wide and high, received ${width} x ${height}`,
    );
  }
}
