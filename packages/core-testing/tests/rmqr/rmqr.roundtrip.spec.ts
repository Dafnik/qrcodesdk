import {describe, expect, test} from 'vite-plus/test';

import {QRCodeSVGRenderer, type QRCodeVisualStyle, qrcode, svgCenterImage} from '@qrcodesdk/core';
import {type QRCodeRMQRVersion, rMQR} from '@qrcodesdk/core/rmqr';
import {alignment, circle, diagonal, finder, rounded} from '@qrcodesdk/core/style';

import {
  QR_CODE_RMQR_CENTER_IMAGE_FIXTURES,
  QR_CODE_RMQR_STYLE_VARIANT_FIXTURES,
  QR_CODE_RMQR_TEST_FIXTURES,
  RMQR_VERSIONS,
  fixtureImageDataURL,
  fixtureRMQRMatrixOptions,
  getAllRMQRCodeCombinations,
} from '../../src';
import {decodeRMQRCodeMatrix, decodeRMQRCodeSvg} from './rmqr-helpers';

describe('rMQR roundtrips', () => {
  test.each([...getAllRMQRCodeCombinations()])(
    'decodes combination $name SVG output',
    async (fixture) => {
      const svg = qrcode(fixture.payload)
        .options(fixtureRMQRMatrixOptions(fixture))
        .render(QRCodeSVGRenderer({style: {moduleSize: 4}}));
      await expect(decodeRMQRCodeSvg(svg)).resolves.toMatchObject({
        text: fixture.payload,
        version: fixture.symbol,
        ecLevel: fixture.errorCorrectionLevel,
        isMirrored: false,
      });
    },
  );

  test.each(RMQR_VERSIONS)('decodes a one-digit %s payload', async (version) => {
    const matrix = qrcode('7')
      .options({symbol: rMQR({version})})
      .matrix();
    await expect(decodeRMQRCodeMatrix(matrix)).resolves.toMatchObject({text: '7', version});
  });

  test.each(['A\u0000B', 'A\u001dB', 'é', '✅日本', '🚀😀', 'Grüße!'])(
    'decodes %j with automatic version selection',
    async (payload) => {
      const matrix = qrcode(payload).options({symbol: rMQR()}).matrix();
      await expect(decodeRMQRCodeMatrix(matrix)).resolves.toMatchObject({text: payload});
    },
  );

  test.each(QR_CODE_RMQR_TEST_FIXTURES)('decodes $name SVG output', async (fixture) => {
    const svg = qrcode(fixture.payload)
      .options(fixtureRMQRMatrixOptions(fixture))
      .render(QRCodeSVGRenderer({style: {moduleSize: 4}}));
    await expect(decodeRMQRCodeSvg(svg)).resolves.toMatchObject({
      text: fixture.payload,
      version: fixture.symbol,
      ecLevel: fixture.errorCorrectionLevel,
    });
  });

  test.each(QR_CODE_RMQR_STYLE_VARIANT_FIXTURES)(
    'decodes $name SVG style variant',
    async (fixture) => {
      const svg = qrcode(fixture.payload)
        .options(fixture.matrixOptions)
        .render(QRCodeSVGRenderer({style: fixture.styling}));
      await expect(decodeRMQRCodeSvg(svg)).resolves.toMatchObject({
        text: fixture.payload,
        version: fixture.symbol,
      });
    },
  );

  const styles: Record<string, QRCodeVisualStyle> = {
    default: {},
    'module size 2': {moduleSize: 2},
    rounded: {modules: rounded()},
    circle: {modules: circle()},
    'finder and alignment styles': {
      modules: diagonal(),
      // ZXing cannot reliably locate rMQR codes whose finder ring or finder sub-pattern center is
      // shaped, while shaped finder centers and finder sub-pattern rings scan.
      finder: finder({center: circle(), color: '#1e3a8a'}),
      alignment: alignment({ring: circle()}),
    },
    colors: {foreground: '#0f172a', background: '#fef3c7'},
  };

  // Since zxing-wasm 3.1.7 (ZXing-C++ 3.2), ZXing cannot locate R11x59, R17x59, and R17x139 drawn
  // with 2-pixel modules, while 1, 3, and 4-pixel modules scan. zint generates the same modules
  // for them, and ZXing cannot decode its symbols at that size either. ZXing-C++ fixes this in
  // zxing-cpp/zxing-cpp@9068ad7 (https://github.com/zxing-cpp/zxing-cpp/issues/1196), after 3.2.0.
  const moduleSize2Failures: readonly QRCodeRMQRVersion[] = ['R17x139'];

  test.each(Object.entries(styles))('decodes SVG output with %s style', async (_, style) => {
    for (const version of ['R7', 'R11x27', 'R13', 'R17x139'] as const) {
      if (style.moduleSize === 2 && moduleSize2Failures.some((failure) => failure === version)) {
        continue;
      }
      const payload = `RMQR-${String(version.length)}`;
      const svg = qrcode(payload)
        .options({symbol: rMQR({version})})
        .render(QRCodeSVGRenderer({style}));
      await expect(decodeRMQRCodeSvg(svg)).resolves.toMatchObject({text: payload});
    }
  });

  // Fails once ZXing decodes these symbols, so they can move back into the style roundtrips.
  test.each(moduleSize2Failures)(
    'still fails to decode %s with module size 2 with ZXing',
    async (version) => {
      const svg = qrcode(`RMQR-${String(version.length)}`)
        .options({symbol: rMQR({version})})
        .render(QRCodeSVGRenderer({style: {moduleSize: 2}}));
      await expect(decodeRMQRCodeSvg(svg)).rejects.toThrow('Unable to decode');
    },
  );

  test.each(QR_CODE_RMQR_CENTER_IMAGE_FIXTURES)(
    'decodes $name SVG center image fixture',
    async (fixture) => {
      const svg = qrcode(fixture.payload)
        .options(fixture.matrixOptions)
        .render(
          QRCodeSVGRenderer({
            style: fixture.style,
            centerImage: svgCenterImage(fixtureImageDataURL(fixture.image), {
              ...fixture.layout,
              aspectRatio: fixture.image.width / fixture.image.height,
            }),
          }),
        );
      await expect(decodeRMQRCodeSvg(svg)).resolves.toMatchObject({
        text: fixture.payload,
        version: fixture.symbol,
      });
    },
  );
});
