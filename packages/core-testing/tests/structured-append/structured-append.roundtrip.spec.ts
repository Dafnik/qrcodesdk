import {describe, expect, test} from 'vite-plus/test';

import {type QRCodePayload, qrcode} from '@qrcodesdk/core';
import {kanji} from '@qrcodesdk/core/kanji';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';
import {
  type QRCodeStructuredAppendOptions,
  structuredAppend,
} from '@qrcodesdk/core/structured-append';

import {createFixturePayload} from '../../src';
import {rasterizeMatrix} from '../../src/decoder';
import {type QRCodeScan, decodeQRCode} from '../../src/decoder/node';
import {shiftJISBytes} from '../shift-jis';

const xor = (bytes: Iterable<number>) => {
  let parity = 0;
  for (const byte of bytes) parity ^= byte;
  return parity;
};
const utf8Parity = (text: string) => xor(new TextEncoder().encode(text));

/** Scans every part and checks its text, position, and version, and the joined text. */
async function expectSequence(
  payload: QRCodePayload,
  options: QRCodeStructuredAppendOptions,
  {size, parity, eci = false}: {size: number; parity: number; eci?: boolean},
): Promise<readonly QRCodeScan[]> {
  const parts = structuredAppend(payload, options);
  expect(parts).toHaveLength(size);
  const scans: QRCodeScan[] = [];
  for (const [index, part] of parts.entries()) {
    const matrix = qrcode(part.payload).options(part.matrix).matrix();
    const {data, width, height} = rasterizeMatrix(matrix, 4);
    const scan = await decodeQRCode(data, width, height);
    expect(scan).toMatchObject({
      text: part.payload,
      ecLevel: options.errorCorrectionLevel ?? 'M',
      version: String((matrix.width - 17) / 4),
      hasECI: eci,
      sequenceIndex: index,
      sequenceSize: size,
      sequenceId: String(parity),
    });
    scans.push(scan);
  }
  expect(scans.map((scan) => scan.text).join('')).toBe(String(payload));
  expect(new Set(scans.map((scan) => scan.version)).size).toBe(1);
  return scans;
}

const LEVELS = ['L', 'M', 'Q', 'H'] as const;
const MODES = {
  numeric: '0123456789',
  alphanumeric: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:',
  octet: 'aé😀→b✅ß',
} as const;
const textOf = (alphabet: string, length: number) => {
  const characters = [...alphabet];
  return Array.from({length}, (_, index) => characters[(index * 11) % characters.length]).join('');
};

describe('structured append roundtrips', () => {
  for (const [mode, alphabet] of Object.entries(MODES)) {
    for (const symbols of [2, 3, 7, 16] as const) {
      test.each(LEVELS)(`decodes ${symbols} ${mode} codes at level %s`, async (level) => {
        const payload = textOf(alphabet, 400);
        await expectSequence(
          payload,
          {symbols, mode: mode as keyof typeof MODES, errorCorrectionLevel: level},
          {size: symbols, parity: utf8Parity(payload)},
        );
      });
    }
  }

  test.each([2, 5, 16] as const)('decodes %i Kanji codes', async (symbols) => {
    const payload = textOf('点茗漢字日本語東京ひらカタ', 300);
    const parity = xor(shiftJISBytes(payload));
    for (const mode of ['auto', 'kanji'] as const) {
      await expectSequence(payload, {symbols, mode, kanji}, {size: symbols, parity});
    }
    // Kanji segments have no octets, so there is nothing to declare as UTF-8.
    await expectSequence(payload, {symbols, kanji, eci: true}, {size: symbols, parity});
  });

  const mixed = 'LOT 20261229 東京タワー, 12345678901234567890 grüße 😀✅. ';

  test.each([2, 4, 16] as const)('decodes %i codes with mixed segments', async (symbols) => {
    const payload = mixed.repeat(8);
    await expectSequence(
      payload,
      {symbols, segmenter: automaticSegmenter},
      {size: symbols, parity: utf8Parity(payload)},
    );
    await expectSequence(
      payload,
      {symbols, segmenter: automaticSegmenter, eci: true, kanji},
      {size: symbols, parity: utf8Parity(payload), eci: true},
    );
  });

  test('decodes Kanji, numeric, and octet segments in one sequence', async () => {
    // Every Kanji character here is in a Kanji segment, and every other one is ASCII.
    const kanjiText = '東京タワー日本語';
    const payload = `${kanjiText}1234567890abc`.repeat(10);
    await expectSequence(
      payload,
      {symbols: 3, segmenter: automaticSegmenter, kanji},
      {
        size: 3,
        parity: xor(shiftJISBytes(kanjiText.repeat(10))) ^ utf8Parity('1234567890abc'.repeat(10)),
      },
    );
  });

  test('decodes every code of a sequence with an ECI, even one with only digits', async () => {
    const payload = `${'1'.repeat(300)}é`;
    await expectSequence(
      payload,
      {symbols: 3, segmenter: automaticSegmenter, eci: true},
      {size: 3, parity: utf8Parity(payload), eci: true},
    );
  });

  test('never splits a character', async () => {
    // The shift moves the emoji across every split point.
    for (let shift = 0; shift < 8; shift++) {
      const payload = 'a'.repeat(shift) + '😀'.repeat(60);
      for (const options of [{symbols: 5}, {version: 2}, {version: 3, eci: true}] as const) {
        const parts = structuredAppend(payload, options);
        await expectSequence(payload, options, {
          size: parts.length,
          parity: utf8Parity(payload),
          eci: 'eci' in options,
        });
      }
    }
  });

  test.each([1, 9, 10, 26, 27, 40] as const)('fills 16 codes of version %i', async (version) => {
    // Digits in version 40-L are the largest payload of all.
    const errorCorrectionLevel = 'L';
    let length = 1;
    for (let step = 1 << 16; step; step >>= 1) {
      try {
        structuredAppend('1'.repeat(length + step), {version, errorCorrectionLevel});
        length += step;
      } catch {
        // The payload is too large, so the next step is smaller.
      }
    }
    if (version === 40) expect(length).toBe(16 * 7083);
    const payload = createFixturePayload('numeric', length, version);
    await expectSequence(
      payload,
      {version, errorCorrectionLevel},
      {size: 16, parity: utf8Parity(payload)},
    );
  });

  test('gives a plain QR code when one is enough', async () => {
    const [part] = structuredAppend('hello', {version: 4});
    const {data, width, height} = rasterizeMatrix(
      qrcode(part!.payload).options(part!.matrix).matrix(),
      4,
    );
    await expect(decodeQRCode(data, width, height)).resolves.toMatchObject({
      text: 'hello',
      sequenceIndex: -1,
      sequenceSize: -1,
      sequenceId: '',
    });
  });
});
