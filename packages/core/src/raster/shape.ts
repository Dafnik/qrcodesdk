import {
  type ArcValues,
  arcPoint,
  cubicPoint,
  parseShapePath,
  resolveArc,
  walkShapePath,
} from '../shape-path';
import type {QRCodeShapePath} from '../types';

/** Coverage of one shape path in 4x4 samples per pixel, from 0 to 16. */
export type Coverage = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly samples: Uint8Array;
};

const SAMPLES = 4;

/**
 * Rasterizes relative shape path data at `scale` pixels per module with the even-odd rule. The
 * coverage origin is the path origin, offset by the integer pixel bounds in `x` and `y`.
 */
export function rasterizeShapePath(
  path: QRCodeShapePath,
  scale: number,
  offsetX = 0,
  offsetY = 0,
): Coverage {
  const polygons = flattenShapePath(path, scale, offsetX, offsetY);
  let minimumX = Infinity;
  let minimumY = Infinity;
  let maximumX = -Infinity;
  let maximumY = -Infinity;
  for (const points of polygons) {
    for (let index = 0; index < points.length; index += 2) {
      minimumX = Math.min(minimumX, points[index]!);
      maximumX = Math.max(maximumX, points[index]!);
      minimumY = Math.min(minimumY, points[index + 1]!);
      maximumY = Math.max(maximumY, points[index + 1]!);
    }
  }
  if (minimumX > maximumX) return {x: 0, y: 0, width: 0, height: 0, samples: new Uint8Array()};
  const x = Math.floor(minimumX);
  const y = Math.floor(minimumY);
  const width = Math.ceil(maximumX) - x;
  const height = Math.ceil(maximumY) - y;
  const samples = new Uint8Array(width * height);
  const crossings: number[] = [];

  for (let sampleRow = 0; sampleRow < height * SAMPLES; sampleRow++) {
    const sampleY = y + (sampleRow + 0.5) / SAMPLES;
    crossings.length = 0;
    for (const points of polygons) {
      for (let index = 0, previous = points.length - 2; index < points.length; index += 2) {
        const x1 = points[previous]!;
        const y1 = points[previous + 1]!;
        const x2 = points[index]!;
        const y2 = points[index + 1]!;
        if (y1 > sampleY !== y2 > sampleY) {
          crossings.push(x1 + ((sampleY - y1) * (x2 - x1)) / (y2 - y1));
        }
        previous = index;
      }
    }
    crossings.sort((left, right) => left - right);
    const rowOffset = Math.floor(sampleRow / SAMPLES) * width;
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      // Sample columns whose centers fall inside the span.
      const start = Math.max(0, Math.ceil((crossings[index]! - x) * SAMPLES - 0.5));
      const end = Math.min(width * SAMPLES, Math.ceil((crossings[index + 1]! - x) * SAMPLES - 0.5));
      for (let sampleColumn = start; sampleColumn < end; sampleColumn++) {
        samples[rowOffset + Math.floor(sampleColumn / SAMPLES)]!++;
      }
    }
  }
  return {x, y, width, height, samples};
}

/** Converts relative `m l h v c a z` path data into closed polygons in pixels. */
function flattenShapePath(
  path: string,
  scale: number,
  offsetX: number,
  offsetY: number,
): number[][] {
  const polygons: number[][] = [];
  let points: number[] = [];
  const add = (x: number, y: number) => points.push(x * scale + offsetX, y * scale + offsetY);

  walkShapePath(parseShapePath('tile', path), ({command, values}, fromX, fromY, x, y) => {
    if (command === 'z') {
      if (points.length >= 6) polygons.push(points);
      points = [];
      return true;
    }
    if (command === 'c') {
      const [x1, y1, x2, y2, dx, dy] = values;
      const steps = curveSteps(
        Math.hypot(x1, y1) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(dx - x2, dy - y2),
        scale,
      );
      // The last step ends exactly at the end point.
      for (let step = 1; step < steps; step++)
        add(...cubicPoint(fromX, fromY, values, step / steps));
    } else if (command === 'a') {
      addArc(fromX, fromY, x, y, values, add, scale);
    }
    add(x, y);
    return true;
  });
  return polygons;
}

function curveSteps(length: number, scale: number): number {
  return Math.max(4, Math.ceil(length * scale));
}

/** Adds the points of an SVG endpoint arc between its start and end. */
function addArc(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  values: ArcValues,
  add: (x: number, y: number) => void,
  scale: number,
): void {
  const resolved = resolveArc(fromX, fromY, toX, toY, values);
  if (!resolved) return;
  const {startAngle, delta} = resolved;
  const steps = curveSteps(Math.abs(delta) * Math.max(resolved.radiusX, resolved.radiusY), scale);
  for (let step = 1; step < steps; step++) {
    add(...arcPoint(resolved, startAngle + (delta * step) / steps));
  }
}
