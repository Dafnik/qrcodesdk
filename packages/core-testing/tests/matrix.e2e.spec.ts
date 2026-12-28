import {create} from 'qrcode';
import qrcodeGenerator from 'qrcode-generator';
import {describe, expect, test} from 'vite-plus/test';

import {qrcode} from '@qrcodesdk/core';
import type {QRCodeErrorCorrectionLevel, QRCodeMask, QRCodeRenderer} from '@qrcodesdk/core';
import {kanji} from '@qrcodesdk/core/kanji';
import {automaticSegmenter} from '@qrcodesdk/core/segmenter';

import {fixtureCapacity, fixtureMatrixOptions} from '../src';
import {
  type QRCodeTestFixture,
  QR_CODE_ECI_TEST_FIXTURE,
  QR_CODE_TEST_FIXTURES,
  TOTAL_QR_CODE_AUTO_MASK_COMBINATIONS,
  TOTAL_QR_CODE_COMBINATIONS,
  TOTAL_QR_CODE_KANJI_COMBINATIONS,
  getAllQRCodeAutoMaskCombinations,
  getAllQRCodeCombinations,
  getAllQRCodeKanjiCombinations,
  matrixToRows,
} from '../src';
import {shiftJISBytes, shiftJISCode} from './shift-jis';

type Rows = number[][];

function payloadLength(payload: string, mode: string): number {
  return mode === 'octet' ? new TextEncoder().encode(payload).length : payload.length;
}

const ECC_LEVELS: QRCodeErrorCorrectionLevel[] = ['L', 'M', 'Q', 'H'];
// Reference libraries produce rows of light and dark modules.
const binaryMatrix: QRCodeRenderer<Rows> = matrixToRows;
const MASKS: QRCodeMask[] = [0, 1, 2, 3, 4, 5, 6, 7];
const ALL_QR_CODE_COMBINATIONS = [...getAllQRCodeCombinations()];
const ALL_QR_CODE_AUTO_MASK_COMBINATIONS = [...getAllQRCodeAutoMaskCombinations()];
const ALL_QR_CODE_KANJI_COMBINATIONS = [...getAllQRCodeKanjiCombinations()];

const REFERENCE_QR_CODE_COMBINATIONS = ALL_QR_CODE_COMBINATIONS;
const REFERENCE_QR_CODE_AUTO_MASK_COMBINATIONS = ALL_QR_CODE_AUTO_MASK_COMBINATIONS;

// The `qrcode` reference scores masks differently in two documented ways, so these inputs
// intentionally choose a different best mask:
// - N3: it counts both 11-module windows around a finder-like core flanked by four light modules
//   on each side. QRCodeSDK counts the core once.
// - N4: it uses an asymmetric ceiling calculation for density penalties. QRCodeSDK keeps its
//   symmetric calculation.
const AUTOMATIC_MASK_DIVERGENCES = new Map<string, {qrcodeSdk: QRCodeMask; reference: QRCodeMask}>([
  ['version-01_ecc-H_mask-auto_mode-alphanumeric', {qrcodeSdk: 1, reference: 2}],
  ['version-03_ecc-H_mask-auto_mode-octet', {qrcodeSdk: 5, reference: 1}],
  ['version-07_ecc-Q_mask-auto_mode-numeric', {qrcodeSdk: 0, reference: 2}],
  ['version-09_ecc-H_mask-auto_mode-alphanumeric', {qrcodeSdk: 7, reference: 5}],
  ['version-12_ecc-M_mask-auto_mode-alphanumeric', {qrcodeSdk: 6, reference: 7}],
  ['version-12_ecc-H_mask-auto_mode-numeric', {qrcodeSdk: 3, reference: 2}],
  ['version-14_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 4, reference: 0}],
  ['version-15_ecc-H_mask-auto_mode-octet', {qrcodeSdk: 2, reference: 6}],
  ['version-16_ecc-M_mask-auto_mode-octet', {qrcodeSdk: 2, reference: 6}],
  ['version-17_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 5, reference: 2}],
  ['version-18_ecc-Q_mask-auto_mode-numeric', {qrcodeSdk: 2, reference: 0}],
  ['version-19_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 0, reference: 2}],
  ['version-20_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 1, reference: 2}],
  ['version-20_ecc-M_mask-auto_mode-octet', {qrcodeSdk: 3, reference: 1}],
  ['version-20_ecc-Q_mask-auto_mode-octet', {qrcodeSdk: 0, reference: 4}],
  ['version-23_ecc-M_mask-auto_mode-alphanumeric', {qrcodeSdk: 1, reference: 5}],
  ['version-23_ecc-Q_mask-auto_mode-alphanumeric', {qrcodeSdk: 6, reference: 1}],
  ['version-24_ecc-L_mask-auto_mode-alphanumeric', {qrcodeSdk: 6, reference: 3}],
  ['version-24_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 2, reference: 1}],
  ['version-25_ecc-M_mask-auto_mode-numeric', {qrcodeSdk: 7, reference: 2}],
  ['version-26_ecc-Q_mask-auto_mode-octet', {qrcodeSdk: 3, reference: 7}],
  ['version-26_ecc-H_mask-auto_mode-octet', {qrcodeSdk: 5, reference: 4}],
  ['version-30_ecc-L_mask-auto_mode-alphanumeric', {qrcodeSdk: 2, reference: 4}],
  ['version-30_ecc-H_mask-auto_mode-octet', {qrcodeSdk: 4, reference: 3}],
  ['version-32_ecc-L_mask-auto_mode-numeric', {qrcodeSdk: 1, reference: 5}],
  ['version-32_ecc-L_mask-auto_mode-alphanumeric', {qrcodeSdk: 5, reference: 2}],
  ['version-32_ecc-M_mask-auto_mode-alphanumeric', {qrcodeSdk: 5, reference: 2}],
  ['version-37_ecc-Q_mask-auto_mode-octet', {qrcodeSdk: 2, reference: 5}],
  ['version-38_ecc-L_mask-auto_mode-alphanumeric', {qrcodeSdk: 5, reference: 2}],
]);

function referenceMatrixQRCodePackage(fixture: QRCodeTestFixture): Rows {
  const encodedData =
    fixture.mode === 'numeric'
      ? [{mode: 'numeric' as const, data: fixture.payload}]
      : fixture.mode === 'alphanumeric'
        ? [{mode: 'alphanumeric' as const, data: fixture.payload}]
        : fixture.mode === 'octet'
          ? [{mode: 'byte' as const, data: new TextEncoder().encode(fixture.payload)}]
          : fixture.mode === 'kanji'
            ? [{mode: 'kanji' as const, data: fixture.payload}]
            : fixture.payload;

  const qr = create(encodedData, {
    errorCorrectionLevel: fixture.errorCorrectionLevel ?? 'M',
    maskPattern: fixture.mask,
    version: fixture.version,
    toSJISFunc: shiftJISCode,
  });

  return Array.from({length: qr.modules.size}, (_, row) =>
    Array.from({length: qr.modules.size}, (_, column) => Number(qr.modules.get(row, column))),
  ) as Rows;
}

function referenceMatrixQRCodeGeneratorPackage(fixture: QRCodeTestFixture): Rows {
  // The ESM build converts Kanji mode data with the same function as byte mode data.
  qrcodeGenerator.stringToBytes =
    fixture.mode === 'kanji'
      ? shiftJISBytes
      : (value) => Array.from(new TextEncoder().encode(value));

  const qr = qrcodeGenerator(fixture.version ?? 0, fixture.errorCorrectionLevel ?? 'M');
  qr.addData(
    fixture.payload,
    fixture.mode === 'numeric'
      ? 'Numeric'
      : fixture.mode === 'alphanumeric'
        ? 'Alphanumeric'
        : fixture.mode === 'kanji'
          ? 'Kanji'
          : 'Byte',
  );
  qr.make(fixture.mask);

  return Array.from({length: qr.getModuleCount()}, (_, row) =>
    Array.from({length: qr.getModuleCount()}, (_, column) => Number(qr.isDark(row, column))),
  ) as Rows;
}

describe('qrcode().render(binaryMatrix)', () => {
  test('provides every unique explicit version, ECC level, mask, and mode combination', () => {
    const combinationKeys = ALL_QR_CODE_COMBINATIONS.map(
      ({version, errorCorrectionLevel, mask, mode}) =>
        `${version}-${errorCorrectionLevel}-${mask}-${mode}`,
    );

    expect(ALL_QR_CODE_COMBINATIONS).toHaveLength(TOTAL_QR_CODE_COMBINATIONS);
    expect(new Set(combinationKeys).size).toBe(TOTAL_QR_CODE_COMBINATIONS);
    expect(new Set(ALL_QR_CODE_COMBINATIONS.map(({name}) => name)).size).toBe(
      TOTAL_QR_CODE_COMBINATIONS,
    );
    for (const {payload, version, errorCorrectionLevel, mode} of ALL_QR_CODE_COMBINATIONS) {
      expect(payloadLength(payload, mode)).toBe(
        fixtureCapacity(version, errorCorrectionLevel, mode),
      );
    }
  });

  test('provides every unique Kanji version, ECC level, and mask combination', () => {
    expect(ALL_QR_CODE_KANJI_COMBINATIONS).toHaveLength(TOTAL_QR_CODE_KANJI_COMBINATIONS);
    expect(new Set(ALL_QR_CODE_KANJI_COMBINATIONS.map(({name}) => name)).size).toBe(
      TOTAL_QR_CODE_KANJI_COMBINATIONS,
    );
    for (const {payload, version, errorCorrectionLevel} of ALL_QR_CODE_KANJI_COMBINATIONS) {
      expect(payload.length).toBe(fixtureCapacity(version, errorCorrectionLevel, 'kanji'));
    }
  });

  test('provides every unique automatic-mask version, ECC level, and mode combination', () => {
    const combinationKeys = ALL_QR_CODE_AUTO_MASK_COMBINATIONS.map(
      ({version, errorCorrectionLevel, mode}) => `${version}-${errorCorrectionLevel}-${mode}`,
    );

    expect(ALL_QR_CODE_AUTO_MASK_COMBINATIONS).toHaveLength(TOTAL_QR_CODE_AUTO_MASK_COMBINATIONS);
    expect(new Set(combinationKeys).size).toBe(TOTAL_QR_CODE_AUTO_MASK_COMBINATIONS);
  });

  test('matches reference matrices for default fixtures that omit ECI', () => {
    for (const fixture of QR_CODE_TEST_FIXTURES.filter(
      (candidate) => !('eci' in candidate) || candidate.eci !== true,
    )) {
      const matrix = qrcode(fixture.payload)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix);
      expect(matrix).toEqual(referenceMatrixQRCodePackage(fixture));
      expect(matrix).toEqual(referenceMatrixQRCodeGeneratorPackage(fixture));
    }
  });

  test('intentionally differs from reference generators when UTF-8 ECI is enabled', () => {
    const matrix = qrcode(QR_CODE_ECI_TEST_FIXTURE.payload)
      .options(fixtureMatrixOptions(QR_CODE_ECI_TEST_FIXTURE))
      .render(binaryMatrix);

    expect(matrix).not.toEqual(referenceMatrixQRCodePackage(QR_CODE_ECI_TEST_FIXTURE));
    expect(matrix).not.toEqual(referenceMatrixQRCodeGeneratorPackage(QR_CODE_ECI_TEST_FIXTURE));
  });

  test('matches the reference generator for automatic mixed-mode encoding without ECI', () => {
    const fixture = {
      name: 'mixed-mode-default-eci',
      payload: 'ABCDE12345678?A1A',
      version: 1 as const,
      mask: 0 as const,
    };

    expect(
      qrcode(fixture.payload)
        .segmenter(automaticSegmenter)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix),
    ).toEqual(referenceMatrixQRCodePackage(fixture));
  });

  test('matches reference matrices for every mask and ECC level', () => {
    for (const errorCorrectionLevel of ECC_LEVELS) {
      for (const mask of MASKS) {
        const matrix = qrcode('MASK TEST 123')
          .errorCorrectionLevel(errorCorrectionLevel)
          .mask(mask)
          .render(binaryMatrix);
        const fixture = {
          name: `MASK TEST ${errorCorrectionLevel} ${mask}`,
          payload: 'MASK TEST 123',
          mode: 'alphanumeric' as const,
          errorCorrectionLevel,
          mask,
        };
        expect(matrix).toEqual(referenceMatrixQRCodePackage(fixture));
        expect(matrix).toEqual(referenceMatrixQRCodeGeneratorPackage(fixture));
      }
    }
  });

  test('matches reference matrix mask selection when the mask is automatic', () => {
    const fixture = {
      name: 'automatic-mask',
      payload: 'AUTO MASK 123',
      mode: 'alphanumeric' as const,
      version: 2 as const,
      errorCorrectionLevel: 'M' as const,
    };
    const matrix = qrcode(fixture.payload)
      .options(fixtureMatrixOptions(fixture))
      .render(binaryMatrix);

    expect(matrix).toEqual(referenceMatrixQRCodePackage(fixture));
  });

  test('matches the reference automatic mask for the numeric version 1 regression', () => {
    const fixture = {
      name: 'automatic-mask-numeric-version-1',
      payload: '1',
      mode: 'numeric' as const,
      version: 1 as const,
      errorCorrectionLevel: 'M' as const,
    };

    expect(
      qrcode(fixture.payload).options(fixtureMatrixOptions(fixture)).render(binaryMatrix),
    ).toEqual(referenceMatrixQRCodePackage(fixture));
  });

  test.each(REFERENCE_QR_CODE_COMBINATIONS)(
    'matches explicit-mask reference matrices for $name',
    (fixture) => {
      const matrix = qrcode(fixture.payload)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix);

      expect(matrix).toEqual(referenceMatrixQRCodePackage(fixture));
      expect(matrix).toEqual(referenceMatrixQRCodeGeneratorPackage(fixture));
    },
  );

  test.each(ALL_QR_CODE_KANJI_COMBINATIONS)(
    'matches Kanji reference matrices for $name',
    (fixture) => {
      const matrix = qrcode(fixture.payload)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix);

      expect(matrix).toEqual(referenceMatrixQRCodePackage(fixture));
      expect(matrix).toEqual(referenceMatrixQRCodeGeneratorPackage(fixture));
    },
  );

  test('matches the reference generator for automatic mixed-mode encoding with Kanji', () => {
    const fixture = {
      name: 'mixed-mode-kanji',
      payload: '東京タワー333',
      kanji,
      version: 1 as const,
      mask: 0 as const,
    };
    const reference = create(
      [
        {mode: 'kanji', data: '東京タワー'},
        {mode: 'numeric', data: '333'},
      ],
      {version: 1, maskPattern: 0, errorCorrectionLevel: 'M', toSJISFunc: shiftJISCode},
    );

    expect(
      qrcode(fixture.payload)
        .segmenter(automaticSegmenter)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix),
    ).toEqual(
      Array.from({length: reference.modules.size}, (_, row) =>
        Array.from({length: reference.modules.size}, (_, column) =>
          Number(reference.modules.get(row, column)),
        ),
      ),
    );
  });

  test.each(REFERENCE_QR_CODE_AUTO_MASK_COMBINATIONS)(
    'matches automatic-mask reference matrix for $name',
    (fixture) => {
      const matrix = qrcode(fixture.payload)
        .options(fixtureMatrixOptions(fixture))
        .render(binaryMatrix);
      const referenceMatrix = referenceMatrixQRCodePackage(fixture);
      const knownDivergence = AUTOMATIC_MASK_DIVERGENCES.get(fixture.name);

      if (!knownDivergence) {
        expect(matrix).toEqual(referenceMatrix);
        return;
      }

      expect(matrix).toEqual(
        qrcode(fixture.payload)
          .options(fixtureMatrixOptions(fixture))
          .mask(knownDivergence.qrcodeSdk)
          .render(binaryMatrix),
      );
      expect(referenceMatrix).toEqual(
        qrcode(fixture.payload)
          .options(fixtureMatrixOptions(fixture))
          .mask(knownDivergence.reference)
          .render(binaryMatrix),
      );
    },
  );
});
