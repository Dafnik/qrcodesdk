import {createFactoryValue} from './factory-value';

/**
 * Stores a value behind a new factory-owned object identity. Renderers read it back with
 * `values.get(image)`, which returns `undefined` for an omitted or foreign image, so renderers
 * without center images do not bundle this function.
 */
export function createStoredCenterImage<T extends object>(
  values: WeakMap<object, T>,
  value: T,
): object {
  const image = createFactoryValue();
  values.set(image, value);
  return image;
}

/** Keeps rendering functions behind factory-owned object identities. */
export function createCenterImageStore<T extends object>() {
  const values = new WeakMap<object, T>();
  return {
    create: (value: T): object => createStoredCenterImage(values, value),
    resolve(image: object | undefined): T | undefined {
      return image === undefined ? undefined : values.get(image);
    },
  };
}
