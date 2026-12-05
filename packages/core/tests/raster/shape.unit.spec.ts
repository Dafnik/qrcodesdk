import {describe, expect, test} from 'vite-plus/test';

import {rasterizeShapePath} from '../../src/raster/shape';
import {cubicPoint, parseShapePath, walkShapePath} from '../../src/shape-path';
import {circle, diagonal, rounded} from '../../src/style';
import type {QRCodeModuleShape} from '../../src/types';

// The internal representation of a prepared shape piece.
type PreparedPath = {readonly data: string};

function pixelCoverage(shape: QRCodeModuleShape, neighbors: number, x: number, y: number): number {
  const module = shape.module as unknown as PreparedPath | readonly (PreparedPath | undefined)[];
  const path = Array.isArray(module) ? module[neighbors] : (module as PreparedPath);
  if (path === undefined) return 16;
  const coverage = rasterizeShapePath(path.data, 16);
  x -= coverage.x;
  y -= coverage.y;
  if (x < 0 || x >= coverage.width || y < 0 || y >= coverage.height) return 0;
  return coverage.samples[y * coverage.width + x]!;
}

describe('shape path rasterization', () => {
  test.each([
    {name: 'rounded isolated module', shape: rounded(), neighbors: 0, corners: [0, 0, 0, 0]},
    {
      name: 'rounded module beside left and top neighbors',
      shape: rounded(),
      neighbors: 5,
      corners: [16, 16, 0, 16],
    },
    {
      name: 'rounded module between left and right neighbors',
      shape: rounded(),
      neighbors: 3,
      corners: [16, 16, 16, 16],
    },
    {
      name: 'zero-radius module',
      shape: rounded({radius: 0}),
      neighbors: 0,
      corners: [16, 16, 16, 16],
    },
    {name: 'diagonal isolated module', shape: diagonal(), neighbors: 0, corners: [0, 16, 0, 16]},
    {
      name: 'diagonal module beside left and bottom neighbors',
      shape: diagonal(),
      neighbors: 9,
      corners: [16, 16, 16, 16],
    },
  ])('draws $name', ({shape, neighbors, corners}) => {
    expect(
      [
        [0, 0],
        [15, 0],
        [15, 15],
        [0, 15],
      ].map(([x, y]) => pixelCoverage(shape, neighbors, x!, y!)),
    ).toEqual(corners);
  });

  test('uses the full radius for a single free corner and caps corners sharing one side', () => {
    expect(pixelCoverage(rounded(), 5, 12, 12)).toBe(16);
    expect(pixelCoverage(rounded({radius: 1}), 5, 12, 12)).toBe(0);
    expect(pixelCoverage(rounded({radius: 1}), 1, 12, 12)).toBe(16);
  });

  test('centers a smaller circle inside its module', () => {
    expect(pixelCoverage(circle(), 0, 3, 8)).toBe(16);
    expect(pixelCoverage(circle({size: 0.5}), 0, 3, 8)).toBe(0);
    expect(pixelCoverage(circle({size: 0.5}), 0, 4, 8)).toBeGreaterThan(0);
    expect(pixelCoverage(circle({size: 0.5}), 0, 8, 8)).toBe(16);
  });

  test('preserves a cubic curve extending toward its second control point', () => {
    const {width, samples} = rasterizeShapePath('m0 0c0 0 10 0 0 1z', 2);
    // The second control point bends the curve into column 8, beyond a four-segment approximation.
    expect(width).toBe(9);
    expect(samples[8]).toBeGreaterThan(1);
  });
});

describe('walkShapePath', () => {
  test('visits each command with absolute start and end points', () => {
    const visits: unknown[] = [];
    const completed = walkShapePath(
      parseShapePath('path', 'm1 1h2v1l-1 1c0 0 0 0 -1 0a1 1 0 0 1 0 -1zm3 0h1z'),
      ({command}, fromX, fromY, x, y) => visits.push([command, fromX, fromY, x, y]) > 0,
    );

    expect(completed).toBe(true);
    expect(visits).toEqual([
      ['m', 0, 0, 1, 1],
      ['h', 1, 1, 3, 1],
      ['v', 3, 1, 3, 2],
      ['l', 3, 2, 2, 3],
      ['c', 2, 3, 1, 3],
      ['a', 1, 3, 1, 2],
      ['z', 1, 2, 1, 1],
      ['m', 1, 1, 4, 1],
      ['h', 4, 1, 5, 1],
      ['z', 5, 1, 4, 1],
    ]);
  });

  test('stops once the visitor returns false', () => {
    let count = 0;
    const completed = walkShapePath(parseShapePath('path', 'm0 0h1v1z'), () => ++count < 2);
    expect([completed, count]).toEqual([false, 2]);
  });

  test('evaluates cubic curves from the current point', () => {
    const values = [0, 1, 1, 1, 1, 0] as const;
    expect(cubicPoint(2, 3, values, 0)).toEqual([2, 3]);
    expect(cubicPoint(2, 3, values, 0.5)).toEqual([2.5, 3.75]);
    expect(cubicPoint(2, 3, values, 1)).toEqual([3, 3]);
  });
});
