import {describe, expect, test} from 'vite-plus/test';

import {encode} from '../../src/matrix/encode';
import {MODE_ALPHANUMERIC, MODE_NUMERIC, MODE_OCTET, validatePayload} from '../../src/matrix/mode';
import {fixturePayload} from '../helpers';
import {bitsToBytes} from './helpers';

function fixtureBytes(length: number): number[] {
  return Array.from(new TextEncoder().encode(fixturePayload('octet', length)));
}

describe('data validation and encoding', () => {
  test('validates numeric, alphanumeric, and octet data', () => {
    expect(validatePayload(MODE_NUMERIC, 12345)).toBe('12345');
    expect(validatePayload(MODE_NUMERIC, 0)).toBe('0');
    expect(validatePayload(MODE_NUMERIC, Number.MAX_SAFE_INTEGER)).toBe(
      String(Number.MAX_SAFE_INTEGER),
    );
    expect(validatePayload(MODE_NUMERIC, '00123')).toBe('00123');
    expect(validatePayload(MODE_NUMERIC, '12A')).toBeUndefined();
    for (const invalidNumber of [
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      expect(validatePayload(MODE_NUMERIC, invalidNumber)).toBeUndefined();
      expect(validatePayload(MODE_OCTET, invalidNumber)).toBeUndefined();
    }

    expect(validatePayload(MODE_ALPHANUMERIC, 'HELLO WORLD:')).toBe('HELLO WORLD:');
    expect(validatePayload(MODE_ALPHANUMERIC, 'hello')).toBeUndefined();
    expect(validatePayload(MODE_ALPHANUMERIC, 'HELLO_WORLD')).toBeUndefined();

    expect(validatePayload(MODE_OCTET, 'Aé')).toEqual([0x41, 0xc3, 0xa9]);
  });

  test('encodes numeric mode with terminator and pad bytes', () => {
    const expectedBits = ['0001', '0000000001', '0001', '0000'].join('');

    expect(encode(1, [{mode: MODE_NUMERIC, payload: '1'}], 6, false)).toEqual(
      bitsToBytes(expectedBits, 6),
    );
  });

  test('encodes alphanumeric pairs and odd trailing characters', () => {
    const expectedBits = ['0010', '000000011', '00111001101', '001100', '0000'].join('');

    expect(encode(1, [{mode: MODE_ALPHANUMERIC, payload: 'ABC'}], 7, false)).toEqual(
      bitsToBytes(expectedBits, 7),
    );
  });

  test('encodes octet data bytes directly without ECI by default', () => {
    const expectedBits = ['0100', '00000010', '01000001', '11111111', '0000'].join('');

    expect(encode(1, [{mode: MODE_OCTET, payload: [0x41, 0xff]}], 6, false)).toEqual(
      bitsToBytes(expectedBits, 6),
    );
  });

  test('encodes UTF-8 ECI assignment 26 before the first octet segment when enabled', () => {
    const expectedBits = [
      '0111',
      '00011010',
      '0100',
      '00000010',
      '01000001',
      '11111111',
      '0000',
    ].join('');

    expect(encode(1, [{mode: MODE_OCTET, payload: [0x41, 0xff]}], 7, true)).toEqual(
      bitsToBytes(expectedBits, 7),
    );
  });

  test('encodes mixed segments with ECI exactly once and one final terminator', () => {
    const expectedBits = [
      '0001',
      '0000000010',
      '0001100',
      '0010',
      '000000010',
      '00111001101',
      '0111',
      '00011010',
      '0100',
      '00000001',
      '11111111',
      '0000',
    ].join('');

    expect(
      encode(
        1,
        [
          {mode: MODE_NUMERIC, payload: '12'},
          {mode: MODE_ALPHANUMERIC, payload: 'AB'},
          {mode: MODE_OCTET, payload: [0xff]},
          {mode: MODE_NUMERIC, payload: '3'},
          {mode: MODE_OCTET, payload: [0x41]},
        ],
        16,
        true,
      ),
    ).toEqual(
      bitsToBytes(
        [
          expectedBits.slice(0, -4),
          '0001',
          '0000000001',
          '0011',
          '0100',
          '00000001',
          '01000001',
          '0000',
        ].join(''),
        16,
      ),
    );
  });

  test('fits maximum-capacity payloads into the available data codewords', () => {
    expect(
      encode(40, [{mode: MODE_NUMERIC, payload: fixturePayload('numeric', 7_089)}], 2_956, false),
    ).toHaveLength(2_956);
    expect(
      encode(
        40,
        [{mode: MODE_ALPHANUMERIC, payload: fixturePayload('alphanumeric', 4_296)}],
        2_956,
        false,
      ),
    ).toHaveLength(2_956);
    expect(
      encode(40, [{mode: MODE_OCTET, payload: fixtureBytes(2_953)}], 2_956, false),
    ).toHaveLength(2_956);
    expect(
      encode(40, [{mode: MODE_OCTET, payload: fixtureBytes(2_952)}], 2_956, true),
    ).toHaveLength(2_956);
  });

  test('rejects payload bits that exceed the data codeword buffer', () => {
    expect(() =>
      encode(1, [{mode: MODE_NUMERIC, payload: fixturePayload('numeric', 35)}], 16, false),
    ).toThrow('QR code payload is too large');
  });
});
