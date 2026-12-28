import {describe, expect, test} from 'vite-plus/test';

import {
  type QRCodeMatrixOptions,
  QRCodeSVGRenderer,
  type QRCodeSVGRendererOptions,
  qrcode,
  svgCenterImage,
} from '@qrcodesdk/core';
import {kanji} from '@qrcodesdk/core/kanji';
import {microQR} from '@qrcodesdk/core/micro';

import {createQRCodeOptionsSplitter} from '../src/component-options';

type SVGComponentOptions = QRCodeSVGRendererOptions & {readonly matrix?: QRCodeMatrixOptions};

describe('createQRCodeOptionsSplitter', () => {
  test('splits matrix options from renderer options', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const [matrix, renderer] = split({
      matrix: {errorCorrectionLevel: 'H'},
      style: {moduleSize: 2},
    });

    expect(matrix).toEqual({errorCorrectionLevel: 'H'});
    expect(renderer).toEqual({style: {moduleSize: 2}});
    expect(split(undefined)).toEqual([undefined, undefined]);
  });

  test('keeps the previous result for new but equal options', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const first = split({matrix: {version: 2}, style: {moduleSize: 2, foreground: '#000000'}});

    expect(split({matrix: {version: 2}, style: {moduleSize: 2, foreground: '#000000'}})).toBe(
      first,
    );
  });

  test('keeps each part while only the other part changes', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const [matrix, renderer] = split({matrix: {version: 2}, style: {moduleSize: 2}});

    const styled = split({matrix: {version: 2}, style: {moduleSize: 3}});
    expect(styled[0]).toBe(matrix);
    expect(styled[1]).not.toBe(renderer);
    expect(styled[1]).toEqual({style: {moduleSize: 3}});

    const versioned = split({matrix: {version: 3}, style: {moduleSize: 3}});
    expect(versioned[0]).toEqual({version: 3});
    expect(versioned[1]).toBe(styled[1]);
  });

  test('detects options mutated in place', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const options = {matrix: {version: 2 as const}, style: {moduleSize: 2}};
    const [matrix, renderer] = split(options);

    options.style.moduleSize = 4;
    const [nextMatrix, nextRenderer] = split(options);
    expect(nextMatrix).toBe(matrix);
    expect(nextRenderer).not.toBe(renderer);
    expect(nextRenderer).toEqual({style: {moduleSize: 4}});
  });

  test('compares factory values by identity', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const image = svgCenterImage('data:image/png;base64,a');
    const [, renderer] = split({centerImage: image});

    expect(split({centerImage: image})[1]).toBe(renderer);
    expect(split({centerImage: svgCenterImage('data:image/png;base64,a')})[1]).not.toBe(renderer);

    const matrixSplit = createQRCodeOptionsSplitter<{matrix?: QRCodeMatrixOptions}>();
    const [m4] = matrixSplit({matrix: {symbol: microQR({version: 'M4'})}});
    const [m1] = matrixSplit({matrix: {symbol: microQR({version: 'M1'})}});
    expect(m1).not.toBe(m4);
    expect(matrixSplit({matrix: {symbol: m1!.symbol, kanji}})[0]).not.toBe(m1);
  });

  test('returns options that render like the given options', () => {
    const split = createQRCodeOptionsSplitter<SVGComponentOptions>();
    const options: SVGComponentOptions = {
      matrix: {symbol: microQR()},
      style: {moduleSize: 2},
      centerImage: svgCenterImage('data:image/png;base64,a'),
    };
    const [matrix, renderer] = split(options);

    expect(qrcode('12345').options(matrix).render(QRCodeSVGRenderer(renderer))).toBe(
      qrcode('12345')
        .options(options.matrix)
        .render(QRCodeSVGRenderer({style: options.style, centerImage: options.centerImage})),
    );
  });
});
