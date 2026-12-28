import {QRCodeError} from './error';
import {createFactoryValue} from './factory-value';

/**
 * Stores a value behind a new factory-owned object identity. Renderers read it back with
 * `resolveStoredCenterImage()`, so renderers without center images do not bundle this function.
 */
export function createStoredCenterImage<T extends object>(
  values: WeakMap<object, T>,
  value: T,
): object {
  const image = createFactoryValue();
  values.set(image, value);
  return image;
}

/**
 * Reads a `centerImage` option back. Rejects every value that `factory` did not create, including
 * values of the same factory in another copy of the package, whose store this copy cannot read.
 */
export function resolveStoredCenterImage<T extends object>(
  values: WeakMap<object, T>,
  image: unknown,
  factory: string,
): T | undefined {
  if (image === undefined) return undefined;
  // `WeakMap#get` returns `undefined` for primitives.
  const value = values.get(image as object);
  if (!value) {
    // Leaves the value out of the message, because it can be a long data URL.
    throw new QRCodeError(
      'INVALID_OPTIONS',
      `QR code centerImage must be a value returned by ${factory}() from the same copy of the package as the renderer`,
      {details: {field: 'centerImage', value: image}},
    );
  }
  return value;
}

/** Keeps rendering functions behind the object identities that `factory` returns. */
export function createCenterImageStore<T extends object>(factory: string) {
  const values = new WeakMap<object, T>();
  return {
    create: (value: T): object => createStoredCenterImage(values, value),
    resolve: (image: unknown): T | undefined => resolveStoredCenterImage(values, image, factory),
  };
}
