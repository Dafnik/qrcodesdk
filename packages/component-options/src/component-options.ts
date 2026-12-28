import type {QRCodeMatrixOptions} from '@qrcodesdk/core';

/** Component options: matrix options plus the options of one renderer. */
type QRCodeComponentOptions = {readonly matrix?: QRCodeMatrixOptions};

/** Matrix options and renderer options, split from the options of a framework component. */
export type QRCodeSplitOptions<T extends QRCodeComponentOptions> = readonly [
  matrix: QRCodeMatrixOptions | undefined,
  renderer: Omit<T, 'matrix'> | undefined,
];

/**
 * Creates the option splitter of one framework component instance. It splits component options
 * into matrix options and renderer options and keeps returning the previous value of each part
 * while that part stays equal by value, so components only re-encode or recreate their renderer
 * when an option changes:
 *
 * - Plain objects and arrays are compared structurally, so a new but equal options literal does
 *   not count as a change.
 * - Every other value is compared by identity. This includes the frozen values that factories
 *   return, such as center images, symbols, and the Kanji table, and functions.
 *
 * Each part is compared with a copy taken when it last changed, so options mutated in place, such
 * as deep reactive Vue or Svelte state, still count as changed. Reading every option while
 * comparing also lets fine-grained reactivity track them. The returned parts are those copies.
 */
export function createQRCodeOptionsSplitter<T extends QRCodeComponentOptions>(): (
  options: T | undefined,
) => QRCodeSplitOptions<T> {
  const matrix = createValueCache<QRCodeMatrixOptions | undefined>();
  const renderer = createValueCache<Omit<T, 'matrix'> | undefined>();
  let result: QRCodeSplitOptions<T> | undefined;
  return (options) => {
    let next: QRCodeSplitOptions<T> = [undefined, undefined];
    if (options) {
      const {matrix: matrixOptions, ...rendererOptions} = options;
      next = [matrixOptions, rendererOptions];
    }
    const matrixValue = matrix(next[0]);
    const rendererValue = renderer(next[1]);
    if (result === undefined || result[0] !== matrixValue || result[1] !== rendererValue) {
      result = [matrixValue, rendererValue];
    }
    return result;
  };
}

/** Returns the previous copy while a value stays equal to it, or a new copy otherwise. */
function createValueCache<T>(): (value: T) => T {
  let cached: {readonly value: T} | undefined;
  return (value) => {
    if (cached && equalByValue(value, cached.value)) return cached.value;
    cached = {value: copyByValue(value)};
    return cached.value;
  };
}

function isComparedByValue(value: unknown): value is Record<string, unknown> | unknown[] {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return false;
  if (Array.isArray(value)) return true;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function copyByValue<T>(value: T): T {
  if (!isComparedByValue(value)) return value;
  if (Array.isArray(value)) return value.map(copyByValue) as T;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, copyByValue(entry)]),
  ) as T;
}

function equalByValue(value: unknown, copy: unknown): boolean {
  if (Object.is(value, copy)) return true;
  if (!isComparedByValue(value) || !isComparedByValue(copy)) return false;
  if (Array.isArray(value) !== Array.isArray(copy)) return false;
  const keys = Object.keys(value);
  if (keys.length !== Object.keys(copy).length) return false;
  return keys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(copy, key) &&
      equalByValue((value as Record<string, unknown>)[key], (copy as Record<string, unknown>)[key]),
  );
}
