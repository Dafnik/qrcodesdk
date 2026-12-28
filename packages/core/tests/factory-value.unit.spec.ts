import {describe, expect, test} from 'vite-plus/test';

import {type QRCodeMatrixOptions, QRCodeSVGRenderer, qrcode} from '../src';
import {kanji} from '../src/kanji';
import {microQR} from '../src/micro';
import {automaticSegmenter} from '../src/segmenter';
import {type QRCodeSVGRendererOptions, svgCenterImage} from '../src/svg';

const isPlain = (value: object) =>
  Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value));

/** The rules by which frameworks decide to replace an object in deeply reactive state. */
const frameworkRules: [name: string, isWrapped: (value: object) => boolean][] = [
  ['Svelte and Solid 1', isPlain],
  [
    'Solid 2',
    (value) => isPlain(value) || Object.prototype.toString.call(value) === '[object Object]',
  ],
  ['Vue', (value) => isPlain(value) && !Object.isFrozen(value)],
];

/** Returns proxies for nested objects, as deeply reactive state does. */
function reactive<T extends object>(target: T, isWrapped: (value: object) => boolean): T {
  // The proxy target is a copy, because proxies must return frozen properties unchanged.
  return new Proxy(
    {...target},
    {
      get(copy, key, receiver): unknown {
        const value: unknown = Reflect.get(copy, key, receiver);
        return typeof value === 'object' && value !== null && isWrapped(value)
          ? reactive(value, isWrapped)
          : value;
      },
    },
  );
}

describe.each(frameworkRules)('factory values in reactive state of %s', (_name, isWrapped) => {
  const matrixOptions: [name: string, payload: string, options: QRCodeMatrixOptions][] = [
    ['auto mode', '漢字テスト', {kanji}],
    ['kanji mode', '漢字テスト', {kanji, mode: 'kanji'}],
    ['a segmenter', '漢字テスト123', {kanji, segmenter: automaticSegmenter}],
    ['a Micro QR code', '漢字', {kanji, symbol: microQR()}],
  ];

  test.each(matrixOptions)('accepts the Kanji table for %s', (_mode, payload, matrix) => {
    const state = reactive({matrix}, isWrapped);

    expect(state.matrix.kanji).toBe(kanji);
    expect(qrcode(payload).options(state.matrix).matrix()).toEqual(
      qrcode(payload).options(matrix).matrix(),
    );
  });

  test('draws a center image', () => {
    const options: QRCodeSVGRendererOptions = {
      centerImage: svgCenterImage('data:image/png;base64,a'),
    };
    const svg = qrcode('HELLO').render(QRCodeSVGRenderer(reactive({options}, isWrapped).options));

    expect(svg).toContain('<image');
    expect(svg).toBe(qrcode('HELLO').render(QRCodeSVGRenderer(options)));
  });

  test.each([{}, Object.freeze({}), svgCenterImage('data:image/png;base64,a')])(
    'rejects %s as Kanji table',
    (value) => {
      const state = reactive({matrix: {kanji: value as never}}, isWrapped);

      expect(() => qrcode('漢字').options(state.matrix).matrix()).toThrow(
        expect.objectContaining({code: 'INVALID_OPTIONS'}),
      );
    },
  );
});
