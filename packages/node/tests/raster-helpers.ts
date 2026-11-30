import type {RGBAPixel} from '@repo/core-testing';
import {
  type QRCodeScan,
  type QRCodeScanFormat,
  decodeQRCode,
} from '@repo/core-testing/decoder/node';
import sharp from 'sharp';

export type DecodedRaster = {width: number; height: number; data: Buffer};

// Decodes PNG, WebP, GIF, and JPEG with libvips so output is verified independently of the encoders.
export async function readRaster(input: Buffer): Promise<DecodedRaster> {
  const {data, info} = await sharp(input)
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
  return {width: info.width, height: info.height, data};
}

/** Scans the code as displayed on a white page, so transparent backgrounds stay light. */
export async function scanRasterQRCode(
  input: Buffer,
  format: QRCodeScanFormat = 'QRCodeModel2',
): Promise<QRCodeScan> {
  // PNG keeps a second lossy encoding of JPEG and WebP input out of the scan.
  const raster = await readRaster(
    await sharp(input).flatten({background: '#ffffff'}).png().toBuffer(),
  );
  return decodeQRCode(new Uint8ClampedArray(raster.data), raster.width, raster.height, format);
}

/** Scans a QR code and returns its text. */
export async function decodeRasterQRCode(input: Buffer): Promise<string> {
  return (await scanRasterQRCode(input)).text;
}

/** Scans a Micro QR code. */
export function decodeRasterMicroQRCode(input: Buffer): Promise<QRCodeScan> {
  return scanRasterQRCode(input, 'MicroQRCode');
}

/** Scans an rMQR code. */
export function decodeRasterRMQRCode(input: Buffer): Promise<QRCodeScan> {
  return scanRasterQRCode(input, 'RMQRCode');
}

export function getRasterPixel(png: DecodedRaster, x: number, y: number): RGBAPixel {
  const index = (png.width * y + x) << 2;

  return {
    red: png.data[index],
    green: png.data[index + 1],
    blue: png.data[index + 2],
    alpha: png.data[index + 3],
  };
}
