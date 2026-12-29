import {describe, expect, test} from 'vite-plus/test';

import {type QRCodeEncodingMode, type QRCodeSegment, qrcode} from '@qrcodesdk/core';
import {kanji} from '@qrcodesdk/core/kanji';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';

import {rasterizeMatrix} from '../src/decoder';
import {decodeQRCode} from '../src/decoder/node';

// One version of each character-count group: 1-9, 10-26, and 27-40.
const VERSIONS = [5, 12, 30] as const;

const TEXTS = {
  numeric: '123456',
  alphanumeric: 'ABC',
  octet: 'ü✅',
  kanji: '漢字日本語東京',
} as const satisfies Record<QRCodeEncodingMode, string>;

const ORDERS: readonly (readonly QRCodeEncodingMode[])[] = [
  ['kanji'],
  ['octet'],
  ['octet', 'kanji'],
  ['kanji', 'octet'],
  ['kanji', 'octet', 'kanji'],
  ['octet', 'kanji', 'octet'],
  ['octet', 'numeric', 'kanji'],
  ['kanji', 'alphanumeric', 'octet'],
  ['alphanumeric', 'kanji', 'numeric', 'octet'],
  ['kanji', 'numeric', 'alphanumeric'],
  ['numeric', 'kanji', 'alphanumeric', 'kanji'],
  ['alphanumeric', 'octet', 'numeric'],
];

const CASES = [false, true].flatMap((eci) =>
  VERSIONS.flatMap((version) =>
    ORDERS.map((modes) => ({
      eci,
      version,
      modes: modes.join(', '),
      segments: modes.map((mode): QRCodeSegment => ({mode, payload: TEXTS[mode]})),
      payload: modes.map((mode) => TEXTS[mode]).join(''),
      mixesECIWithKanji: eci && modes.includes('octet') && modes.includes('kanji'),
    })),
  ),
);

describe('ECI, Kanji, and octet segment roundtrips', () => {
  test.each(CASES)(
    'decodes automatic segments of $modes text at version $version with eci $eci',
    async ({payload, version, eci}) => {
      const builder = qrcode(payload).segmenter(automaticSegmenter).kanji(kanji).eci(eci);
      expect(await decode(builder.version(version))).toBe(payload);
    },
  );

  test.each(CASES.filter(({mixesECIWithKanji}) => !mixesECIWithKanji))(
    'decodes custom $modes segments at version $version with eci $eci',
    async ({payload, segments, version, eci}) => {
      const builder = qrcode(payload)
        .segmenter(() => segments)
        .kanji(kanji)
        .eci(eci);
      expect(await decode(builder.version(version))).toBe(payload);
    },
  );

  // Scanners would read the Shift JIS bytes of the Kanji segments in another encoding.
  test.each(CASES.filter(({mixesECIWithKanji}) => mixesECIWithKanji))(
    'rejects custom $modes segments at version $version with eci $eci',
    ({payload, segments, version, eci}) => {
      const builder = qrcode(payload)
        .segmenter(() => segments)
        .kanji(kanji)
        .eci(eci);
      expect(() => builder.version(version).matrix()).toThrow(
        expect.objectContaining({code: 'INVALID_PAYLOAD'}),
      );
    },
  );

  test.each(['ü漢字日本語東京', '漢字日本語東京ü', '東京タワー 333m', '漢A字B日C', '漢字ABC123'])(
    'decodes %s with a selected version',
    async (payload) => {
      for (const eci of [false, true]) {
        const builder = qrcode(payload).kanji(kanji).eci(eci);
        expect(await decode(builder)).toBe(payload);
        expect(await decode(builder.segmenter(automaticSegmenter))).toBe(payload);
      }
    },
  );

  test('decodes forced Kanji mode with ECI', async () => {
    const builder = qrcode(TEXTS.kanji).mode('kanji').kanji(kanji).eci(true);
    expect(await decode(builder)).toBe(TEXTS.kanji);
  });
});

async function decode(builder: ReturnType<typeof qrcode>): Promise<string> {
  const {data, width, height} = rasterizeMatrix(builder.matrix(), 4);
  return (await decodeQRCode(data, width, height)).text;
}
