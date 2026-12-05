import {describe, expect, test} from 'vite-plus/test';

import {type QRCodeMatrix, qrcode} from '../src';
import {
  type ɵQRCodeDrawing as QRCodeDrawing,
  type ɵQRCodeStylePart as QRCodeStylePart,
  ɵcreateQRCodeCenterImagePlacement as createQRCodeCenterImagePlacement,
  ɵcreateQRCodeStyler as createQRCodeStyler,
} from '../src/internal';
import {QR_CODE_MODULE_ROLES} from '../src/matrix';
import {alignment, circle, finder, rounded} from '../src/style';
import {fromRows} from './helpers';

const {finderRing, finderCenter, alignmentRing, alignmentCenter} = QR_CODE_MODULE_ROLES;

function area(rects: readonly number[]): number {
  let total = 0;
  for (let index = 0; index < rects.length; index += 4) {
    total += rects[index + 2]! * rects[index + 3]!;
  }
  return total;
}

function tileCount(layer: QRCodeDrawing['layers'][number]): number {
  return layer.tiles.reduce((count, [, positions]) => count + positions.length / 2, 0);
}

function countDark(matrix: QRCodeMatrix, roles?: readonly number[]): number {
  let count = 0;
  for (let index = 0; index < matrix.modules.length; index++) {
    if (matrix.modules[index] && (!roles || roles.includes(matrix.roles[index]!))) count++;
  }
  return count;
}

describe('createQRCodeStyler', () => {
  test('creates no layers for a matrix without dark modules', () => {
    expect(createQRCodeStyler()(fromRows([[0]])).layers).toEqual([]);
  });

  test('reports layout and the lowercase background color', () => {
    const drawing = createQRCodeStyler({moduleSize: 3, quietZone: 2, background: '#ABCDEF'})(
      qrcode('layout').matrix(),
    );

    expect(drawing).toMatchObject({
      moduleWidth: 21,
      moduleHeight: 21,
      moduleSize: 3,
      quietZone: 2,
      viewWidth: 25,
      viewHeight: 25,
      outputWidth: 75,
      outputHeight: 75,
      background: '#abcdef',
    });
  });

  test('draws an unstyled matrix as one layer of filled rectangles', () => {
    const matrix = qrcode('plain').matrix();
    const {layers} = createQRCodeStyler({foreground: '#123456'})(matrix);

    expect(layers).toHaveLength(1);
    expect(layers[0]!.color).toBe('#123456');
    expect(layers[0]!.tiles).toEqual([]);
    expect(area(layers[0]!.rects)).toBe(countDark(matrix));
  });

  test('shapes every module except unstyled finders, which stay square', () => {
    const matrix = qrcode('shaped').version(2).matrix();
    const [layer] = createQRCodeStyler({modules: circle()})(matrix).layers;
    const finders = [finderRing, finderCenter];

    expect(tileCount(layer!)).toBe(countDark(matrix) - countDark(matrix, finders));
    expect(area(layer!.rects)).toBe(countDark(matrix, finders));
  });

  test('draws finder parts separately from the remaining modules', () => {
    const matrix = qrcode('finder').matrix();
    const [finderLayer, moduleLayer] = createQRCodeStyler({
      finder: finder({ring: rounded(), color: '#ff0000'}),
    })(matrix).layers;

    expect(finderLayer!.color).toBe('#ff0000');
    expect(finderLayer!.tiles).toEqual([[rounded().finderRing, [4, 4, 18, 4, 4, 18]]]);
    expect(area(finderLayer!.rects)).toBe(27);
    expect(area(moduleLayer!.rects)).toBe(
      countDark(matrix) - countDark(matrix, [finderRing, finderCenter]),
    );
  });

  test('draws every alignment pattern through its part', () => {
    const matrix = qrcode('alignment').version(7).matrix();
    const [alignmentLayer, moduleLayer] = createQRCodeStyler({
      quietZone: 0,
      alignment: alignment({center: circle(), color: '#00ff00'}),
    })(matrix).layers;

    expect(alignmentLayer!.color).toBe('#00ff00');
    // Version 7 has six alignment patterns: square rings and dot centers.
    expect(area(alignmentLayer!.rects)).toBe(6 * 16);
    expect(alignmentLayer!.tiles[0]![1]).toContain(22);
    expect(tileCount(alignmentLayer!)).toBe(6);
    expect(area(moduleLayer!.rects)).toBe(
      countDark(matrix) - countDark(matrix, [alignmentRing, alignmentCenter]),
    );
  });

  test('merges parts that share the foreground color into one layer', () => {
    const {layers} = createQRCodeStyler({finder: finder(), alignment: alignment()})(
      qrcode('shared').version(2).matrix(),
    );

    expect(layers).toHaveLength(1);
  });

  test('runs custom parts with role and area claims in matrix coordinates', () => {
    const corner: QRCodeStylePart = (context) => {
      context.claimRoles(finderRing, finderCenter);
      context.claimArea(9, 9, 3, 3);
      context.layer('#00ff00').rect(0, 0, 1, 1);
    };
    const matrix = qrcode('custom part').matrix();
    const {layers} = createQRCodeStyler({quietZone: 1}, [corner])(matrix);
    const cleared = [9, 10, 11].flatMap((y) =>
      [9, 10, 11].map((x) => matrix.modules[y * matrix.width + x]!),
    );

    expect(layers[0]!.rects).toEqual([1, 1, 1, 1]);
    expect(area(layers[1]!.rects)).toBe(
      countDark(matrix) -
        countDark(matrix, [finderRing, finderCenter]) -
        cleared.filter(Boolean).length,
    );
  });

  test('merges factory colors case-insensitively with the foreground', () => {
    const draw = createQRCodeStyler({foreground: '#abcdef', finder: finder({color: '#ABCDEF'})});
    const {layers} = draw(qrcode('colors').matrix());
    expect(layers).toHaveLength(1);
    expect(layers[0]!.color).toBe('#abcdef');
  });

  test('clears every module touched by a fractional claimed area', () => {
    const matrix = fromRows([
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ]);
    const draw = createQRCodeStyler({quietZone: 0}, [
      (context) => {
        context.claimArea(0.5, 0.5, 1, 1);
        expect(context.isAreaCleared(0, 0, 2, 2)).toBe(true);
        expect(context.isAreaCleared(0, 0, 3, 3)).toBe(false);
      },
    ]);
    expect(draw(matrix).layers[0]!.rects).toEqual([2, 0, 1, 2, 0, 2, 3, 1]);
    const empty = createQRCodeStyler({}, [(context) => context.claimArea(0.5, 0.5, 0, 1)]);
    expect(area(empty(matrix).layers[0]!.rects)).toBe(9);
  });

  test('rejects non-finite or negative cleared areas', () => {
    for (const part of [
      (context: Parameters<QRCodeStylePart>[0]) => context.claimArea(NaN, 0, 1, 1),
      (context: Parameters<QRCodeStylePart>[0]) => context.claimArea(0, 0, -1, 1),
    ]) {
      expect(() => createQRCodeStyler({}, [part])(fromRows([[1]]))).toThrowError(
        expect.objectContaining({code: 'INVALID_OPTIONS'}),
      );
    }
  });

  test('snapshots options when the styler is created', () => {
    const style = {moduleSize: 3, quietZone: 2};
    const draw = createQRCodeStyler(style);
    style.moduleSize = 99;

    expect(draw(qrcode('snapshot').matrix()).moduleSize).toBe(3);
  });

  test('runs renderer clearing before finder and alignment styles', () => {
    const matrix = qrcode('cleared patterns').version(7).matrix();
    const draw = createQRCodeStyler(
      {finder: finder({color: '#ff0000'}), alignment: alignment({color: '#00ff00'})},
      [(context) => context.claimArea(0, 0, matrix.width, matrix.width)],
    );
    expect(draw(matrix).layers).toEqual([]);
  });

  test('keeps finder and alignment patterns that a default center image only partly covers', () => {
    for (const version of [1, 2, 3] as const) {
      const matrix = qrcode('partly covered').version(version).matrix();
      const {part} = createQRCodeCenterImagePlacement({padding: 2});
      const {layers} = createQRCodeStyler(
        {
          finder: finder({ring: circle(), center: circle(), color: '#ff0000'}),
          alignment: alignment({ring: circle(), center: circle(), color: '#00ff00'}),
        },
        [part],
      )(matrix);

      const finderLayer = layers.find(({color}) => color === '#ff0000');
      expect(tileCount(finderLayer!)).toBe(6);
    }
  });
});

describe('fractional layers', () => {
  test('marks only layers with rectangles off the module grid', () => {
    const matrix = qrcode('fractional').matrix();
    const offGrid: QRCodeStylePart = (context) => context.layer('#ff0000').rect(0.5, 0, 1, 1);
    const onGrid: QRCodeStylePart = (context) => context.layer('#00ff00').rect(0, 0, 2, 1);
    const {layers} = createQRCodeStyler({quietZone: 0}, [offGrid, onGrid])(matrix);

    expect(layers.map(({color, fractional}) => [color, fractional])).toEqual([
      ['#ff0000', true],
      ['#00ff00', false],
      ['#000000', false],
    ]);
  });
});

describe('createQRCodeCenterImagePlacement', () => {
  test('places the image box in view coordinates', () => {
    const drawing = createQRCodeStyler({quietZone: 4})(qrcode('image').matrix());

    expect(createQRCodeCenterImagePlacement({size: 0.4}).place(drawing)).toEqual({
      x: 10.3,
      y: 10.3,
      width: 8.4,
      height: 8.4,
    });
  });

  test.each([
    [1, 5, 5],
    [2, 5, 7],
    [0.5, 7, 5],
  ])(
    'clears the fitted image and its padding at aspect ratio %s',
    (aspectRatio, startX, startY) => {
      const matrix = qrcode('image').matrix();
      const {part} = createQRCodeCenterImagePlacement({size: 0.4, padding: 1}, aspectRatio);
      const drawing = createQRCodeStyler({quietZone: 0}, [part])(matrix);
      // The long axis clears modules 5 through 15 and the short axis clears 7 through 13.
      let cleared = 0;
      for (let y = startY; y < matrix.height - startY; y++) {
        for (let x = startX; x < matrix.width - startX; x++) {
          cleared += matrix.modules[y * matrix.width + x]!;
        }
      }

      expect(area(drawing.layers[0]!.rects)).toBe(countDark(matrix) - cleared);
      const kept = createQRCodeStyler({quietZone: 0}, [
        createQRCodeCenterImagePlacement({clearBackground: false}).part,
      ])(matrix);
      expect(area(kept.layers[0]!.rects)).toBe(countDark(matrix));
    },
  );

  test('reads a function aspect ratio whenever the image is placed', () => {
    const drawing = createQRCodeStyler({quietZone: 0})(qrcode('image').matrix());
    let aspectRatio = 2;
    const {place} = createQRCodeCenterImagePlacement({size: 0.4}, () => aspectRatio);

    expect(place(drawing)).toMatchObject({width: 8.4, height: 4.2});
    aspectRatio = 0.5;
    expect(place(drawing)).toMatchObject({width: 4.2, height: 8.4});
  });

  test('skips alignment patterns behind the image', () => {
    const matrix = qrcode('alignment behind image').version(7).matrix();
    const [alignmentLayer] = createQRCodeStyler(
      {quietZone: 0, alignment: alignment({color: '#00ff00'})},
      [createQRCodeCenterImagePlacement({size: 0.2, padding: 0}).part],
    )(matrix).layers;

    // The center alignment pattern of version 7 is behind the image; five patterns remain.
    expect(area(alignmentLayer!.rects)).toBe(5 * 17);
  });

  test.each([
    [{size: 2}, 'centerImage.size'],
    [{padding: -1}, 'centerImage.padding'],
  ])('validates the layout %#', (layout, field) => {
    expect(() => createQRCodeCenterImagePlacement(layout as never)).toThrowError(
      expect.objectContaining({details: expect.objectContaining({field})}),
    );
  });

  test.each([0, -1, Number.NaN, Infinity])('rejects the aspect ratio %s', (aspectRatio) => {
    expect(() => createQRCodeCenterImagePlacement(undefined, aspectRatio)).toThrowError(
      expect.objectContaining({
        details: expect.objectContaining({field: 'centerImage.aspectRatio'}),
      }),
    );
  });
});
