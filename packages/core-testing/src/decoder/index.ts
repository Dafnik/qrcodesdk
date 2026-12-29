import {type ReadResult, readBarcodes} from 'zxing-wasm/reader';

import type {QRCodeMatrix} from '@qrcodesdk/core';

import {largestQRCode} from './largest-qrcode';

/**
 * Decodes QR codes, Micro QR codes, and rMQR codes with ZXing-C++. Prepare the WebAssembly binary first: Node.js
 * tests import `@repo/core-testing/decoder/node`, and browser tests call `prepareZXingModule()` with
 * the URL of `zxing-wasm/reader/zxing_reader.wasm`.
 */
export type QRCodeScan = Pick<
  ReadResult,
  | 'text'
  | 'version'
  | 'ecLevel'
  | 'isMirrored'
  | 'format'
  | 'hasECI'
  | 'sequenceIndex'
  | 'sequenceSize'
  | 'sequenceId'
>;

/** ZXing's `QRCode` format includes every QR symbology, so standard scans ask for Model 2. */
export type QRCodeScanFormat = 'QRCodeModel2' | 'MicroQRCode' | 'RMQRCode';

/**
 * Scans RGBA pixels for one symbol of the given format and throws when none is found. Dark
 * modules must be on a light background: inverted symbols are not read.
 */
export async function decodeQRCode(
  data: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  format: QRCodeScanFormat = 'QRCodeModel2',
): Promise<QRCodeScan> {
  const results = await readBarcodes(
    {data, width, height, colorSpace: 'srgb'},
    {
      formats: [format],
      tryHarder: true,
      tryInvert: false,
      maxNumberOfSymbols: 0,
      textMode: 'Plain',
    },
  );
  const result = largestQRCode(results);
  if (!result) {
    throw new Error(`Unable to decode ${format} rendered to ${width}x${height} pixels`);
  }
  const {text, version, ecLevel, isMirrored, hasECI} = result;
  const {sequenceIndex, sequenceSize, sequenceId} = result;
  return {
    text,
    version,
    ecLevel,
    isMirrored,
    format: result.format,
    hasECI,
    sequenceIndex,
    sequenceSize,
    sequenceId,
  };
}

/** Scans RGBA pixels for one Micro QR code and throws when none is found. */
export function decodeMicroQRCode(
  data: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
): Promise<QRCodeScan> {
  return decodeQRCode(data, width, height, 'MicroQRCode');
}

/** Scans a Micro QR matrix drawn with 4-pixel modules and a quiet zone of 2 modules. */
export function decodeMicroQRCodeMatrix(matrix: QRCodeMatrix): Promise<QRCodeScan> {
  const {data, width, height} = rasterizeMatrix(matrix, 2);
  return decodeMicroQRCode(data, width, height);
}

/** Scans RGBA pixels for one rMQR code and throws when none is found. */
export function decodeRMQRCode(
  data: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
): Promise<QRCodeScan> {
  return decodeQRCode(data, width, height, 'RMQRCode');
}

/** Scans an rMQR matrix drawn with 4-pixel modules and a quiet zone of 2 modules. */
export function decodeRMQRCodeMatrix(matrix: QRCodeMatrix): Promise<QRCodeScan> {
  const {data, width, height} = rasterizeMatrix(matrix, 2);
  return decodeRMQRCode(data, width, height);
}

/** Draws a matrix as RGBA pixels with 4-pixel modules and the given quiet zone in modules. */
export function rasterizeMatrix(
  matrix: QRCodeMatrix,
  quietZone: number,
): {data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number} {
  const scale = 4;
  const width = (matrix.width + 2 * quietZone) * scale;
  const height = (matrix.height + 2 * quietZone) * scale;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const row = Math.floor(y / scale) - quietZone;
      const column = Math.floor(x / scale) - quietZone;
      if (
        row >= 0 &&
        column >= 0 &&
        row < matrix.height &&
        column < matrix.width &&
        matrix.modules[row * matrix.width + column]
      ) {
        data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
      }
    }
  }
  return {data, width, height};
}
