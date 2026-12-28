import {describe, expect, test, vi} from 'vite-plus/test';

import {type QRCodeMatrixOptions, type QRCodePayload, qrcode} from '../../src';
import {MAX_PAYLOAD_LENGTH} from '../../src/matrix/payload';
import {microQR} from '../../src/micro';
import {rMQR} from '../../src/rmqr';
import {automaticSegmenter} from '../../src/segmenter';

const OPTIONS: [name: string, options: QRCodeMatrixOptions][] = [
  ['standard', {}],
  ['segmented', {segmenter: automaticSegmenter}],
  ['octet', {mode: 'octet'}],
  ['Micro QR', {symbol: microQR()}],
  ['Micro QR with a fallback', {symbol: microQR({fallback: true})}],
  ['rMQR', {symbol: rMQR()}],
];

describe.each(OPTIONS)('%s payload validation', (_name, options) => {
  const generate = (payload: unknown) =>
    qrcode(payload as QRCodePayload)
      .options(options)
      .matrix();

  test.each([
    ['undefined', undefined],
    ['null', null],
    ['a boolean', true],
    ['an object', {}],
    ['an array', ['1']],
    ['a bigint', 1n],
    ['a symbol', Symbol('payload')],
    ['a String object', new String('1')],
    ['a negative number', -1],
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['an unsafe integer', Number.MAX_SAFE_INTEGER + 1],
  ])('rejects %s', (_type, payload) => {
    expect(() => generate(payload)).toThrowError(
      expect.objectContaining({code: 'INVALID_PAYLOAD', details: {payload}}),
    );
  });

  test.each(['\ud800', 'a\udc00', '\ude00\ud83d'])(
    'rejects the unpaired surrogate in %j',
    (payload) => {
      expect(() => generate(payload)).toThrowError(
        expect.objectContaining({
          code: 'INVALID_PAYLOAD',
          message: 'QR code payload is invalid: unpaired UTF-16 surrogate',
          details: {payload},
        }),
      );
    },
  );

  test('accepts empty text, zero, and surrogate pairs', () => {
    for (const payload of ['', 0, '🚀']) expect(() => generate(payload)).not.toThrow();
  });
});

describe('payload length limit', () => {
  test('is the capacity of the largest symbol', () => {
    const digits = '1'.repeat(MAX_PAYLOAD_LENGTH);
    expect(qrcode(digits).errorCorrectionLevel('L').matrix().width).toBe(177);
    expect(() => qrcode(`${digits}1`).errorCorrectionLevel('L').matrix()).toThrowError(
      expect.objectContaining({code: 'PAYLOAD_TOO_LARGE', details: {}}),
    );
  });

  test('rejects longer payloads without calling the segmenter', () => {
    const segmenter = vi.fn(automaticSegmenter);
    expect(() =>
      qrcode('a'.repeat(MAX_PAYLOAD_LENGTH + 1))
        .segmenter(segmenter)
        .matrix(),
    ).toThrowError(expect.objectContaining({code: 'PAYLOAD_TOO_LARGE'}));
    expect(segmenter).not.toHaveBeenCalled();
  });

  test.each<[options: QRCodeMatrixOptions, details: object]>([
    [{version: 40}, {version: 40}],
    [{symbol: microQR({version: 'M4'})}, {version: 'M4'}],
    [{symbol: microQR({version: 'M4', fallback: true})}, {}],
    [{symbol: rMQR({version: 'R17'})}, {version: 'R17'}],
    [{symbol: rMQR()}, {}],
  ])('reports the pinned version of %j', (options, details) => {
    expect(() =>
      qrcode('1'.repeat(MAX_PAYLOAD_LENGTH + 1))
        .options(options)
        .matrix(),
    ).toThrowError(expect.objectContaining({code: 'PAYLOAD_TOO_LARGE', details}));
  });

  test('still reports invalid options first', () => {
    expect(() =>
      qrcode('1'.repeat(MAX_PAYLOAD_LENGTH + 1))
        .version(41 as never)
        .matrix(),
    ).toThrowError(expect.objectContaining({code: 'INVALID_OPTIONS'}));
  });
});
