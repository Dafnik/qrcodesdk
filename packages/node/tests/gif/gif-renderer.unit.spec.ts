import {QR_CODE_STYLING_FIXTURES} from '@repo/core-testing';
import sharp from 'sharp';
import {describe, expect, test} from 'vite-plus/test';

import {QRCodeError, qrcode} from '@qrcodesdk/core';
import {alignment, circle, finder} from '@qrcodesdk/core/style';

import {QRCodeGIFRenderer, QRCodePNGRenderer, rasterCenterImage} from '../../src';
import {getRasterPixel, readRaster} from '../raster-helpers';

describe('QRCodeGIFRenderer', () => {
  test('returns a GIF89a Buffer with the output dimensions', () => {
    const gif = qrcode('gif').render(QRCodeGIFRenderer({style: {moduleSize: 3, quietZone: 2}}));
    expect(Buffer.isBuffer(gif)).toBe(true);
    expect(gif.toString('latin1', 0, 6)).toBe('GIF89a');
    expect(gif.readUInt16LE(6)).toBe(25 * 3);
    expect(gif.readUInt16LE(8)).toBe(25 * 3);
    expect(gif[gif.length - 1]).toBe(0x3b);
  });

  test.each(QR_CODE_STYLING_FIXTURES.slice(0, 6))(
    'matches the PNG pixels of the opaque $name styling fixture',
    async ({payload, matrixOptions, styling}) => {
      const builder = qrcode(payload).options(matrixOptions);
      const gif = await readRaster(builder.render(QRCodeGIFRenderer({style: styling})));
      const png = await readRaster(builder.render(QRCodePNGRenderer({style: styling})));
      expect(gif.data.equals(png.data)).toBe(true);
    },
  );

  test('makes pixels below the transparency threshold transparent', async () => {
    const style = {
      moduleSize: 8,
      quietZone: 1,
      background: '#ffffff00' as const,
      modules: circle(),
    };
    const builder = qrcode('transparent');
    const gif = await readRaster(builder.render(QRCodeGIFRenderer({style})));
    expect(getRasterPixel(gif, 0, 0).alpha).toBe(0);
    expect(getRasterPixel(gif, 12, 12)).toEqual({red: 0, green: 0, blue: 0, alpha: 255});

    const opaque = await readRaster(
      builder.render(QRCodeGIFRenderer({style, transparency: {threshold: 0}})),
    );
    expect(getRasterPixel(opaque, 0, 0).alpha).toBe(255);
  });

  test('keeps module colors exact when a center image needs color reduction', async () => {
    const width = 64;
    const pixels = Buffer.alloc(width * width * 4);
    for (let index = 0; index < width * width; index++) {
      pixels.set([index % 256, (index * 7) % 256, (index * 13) % 256, 255], index * 4);
    }
    const logo = await sharp(pixels, {raw: {width, height: width, channels: 4}})
      .png()
      .toBuffer();
    const gif = await readRaster(
      qrcode('many colors')
        .errorCorrection('H')
        .render(
          QRCodeGIFRenderer({
            style: {moduleSize: 8, foreground: '#123456', background: '#fedcba'},
            centerImage: rasterCenterImage(logo, {size: 0.3}),
          }),
        ),
    );
    expect(getRasterPixel(gif, 0, 0)).toEqual({red: 254, green: 220, blue: 186, alpha: 255});
    expect(getRasterPixel(gif, 32 + 4, 32 + 4)).toEqual({
      red: 0x12,
      green: 0x34,
      blue: 0x56,
      alpha: 255,
    });
  });

  test('keeps styled colors exact and edges clean around a scaled center image', async () => {
    // Opaque stripes in many colors, surrounded by transparent green pixels.
    const width = 24;
    const pixels = Buffer.alloc(width * width * 4);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const edge = Math.min(x, y, width - 1 - x, width - 1 - y) < 4;
        const color = edge ? [0, 255, 0, 0] : [200 + y, 0, (y * 60) % 256, 255];
        pixels.set(color, (y * width + x) * 4);
      }
    }
    const logo = await sharp(pixels, {raw: {width, height: width, channels: 4}})
      .png()
      .toBuffer();
    const gif = await readRaster(
      qrcode('scaled logo')
        .options({version: 6, errorCorrectionLevel: 'H'})
        .render(
          QRCodeGIFRenderer({
            style: {
              moduleSize: 8,
              quietZone: 4,
              foreground: '#123456',
              background: '#ffffff00',
              finder: finder({color: '#4c285e'}),
              alignment: alignment({color: '#0b7a3b'}),
            },
            centerImage: rasterCenterImage(logo, {size: 0.4}),
          }),
        ),
    );
    const colors = new Map<string, number>();
    const middle = gif.width / 2;
    for (let y = 0; y < gif.height; y++) {
      for (let x = 0; x < gif.width; x++) {
        const {red, green, blue, alpha} = getRasterPixel(gif, x, y);
        if (Math.max(Math.abs(x - middle), Math.abs(y - middle)) <= 72) {
          // The edge fades to transparent without showing the hidden green.
          expect(alpha === 0 || green! <= 2).toBe(true);
        } else {
          const color = [red, green, blue, alpha].join();
          colors.set(color, (colors.get(color) ?? 0) + 1);
        }
      }
    }
    expect([...colors.keys()].sort()).toEqual(
      ['0,0,0,0', '11,122,59,255', '18,52,86,255', '76,40,94,255'].sort(),
    );
  });

  test.each([-1, 1.5, 257, Number.NaN])('rejects transparency threshold %s', (threshold) => {
    expect(() => QRCodeGIFRenderer({transparency: {threshold}})).toThrowError(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
        details: {field: 'transparency.threshold', value: threshold},
      }) as QRCodeError,
    );
  });
});
