// Keep the typed storage private while consumers receive immutable arrays.
export const arrayStorage = new WeakMap<readonly number[], Uint8Array>();

/** Copies typed storage into a frozen public array and retains the storage for internal reads. */
export function toPublicArray<T extends number>(values: Uint8Array): readonly T[] {
  const copy: T[] = [];
  copy.length = values.length;
  for (let index = 0; index < values.length; index++) copy[index] = values[index] as T;
  arrayStorage.set(copy, values);
  return Object.freeze(copy);
}
