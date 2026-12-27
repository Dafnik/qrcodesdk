import {createEffect, createMemo} from 'solid-js';

/**
 * Returns the props without `keys`, as one reactive object for a spread. Solid 1 provides
 * `splitProps` and Solid 2 provides `omit`, but neither exists in both majors.
 */
export function omitProps<T extends object, K extends keyof T>(props: T, ...keys: K[]) {
  const omitted = new Set<PropertyKey>(keys);
  return createMemo(() => {
    const attributes = Object.keys(props)
      .filter((key) => !omitted.has(key))
      .map((key) => [key, props[key as keyof T]]);
    return Object.fromEntries(attributes) as Omit<T, K>;
  });
}

const APPLIED = Symbol();

/**
 * Runs `apply` with the value of `read` in the browser, and again whenever `read` changes. Errors
 * from both reach the closest error boundary. `clear` runs first when `read` throws in Solid 2.
 */
export function createClientEffect<T>(read: () => T, apply: (value: T) => void, clear: () => void) {
  if (typeof document === 'undefined') return;

  // Solid 2 calls `compute(undefined)` and passes its result to `effect`. Solid 1 calls only
  // `compute`, with the second argument as its first previous value, so it applies the value
  // itself. This avoids detecting the installed major.
  const handlers = {
    effect: apply,
    // Without this handler, Solid 2 only logs errors from `compute`. Errors thrown here reach the
    // boundary. Solid does not call it for pending async values.
    error(error: unknown) {
      clear();
      throw error;
    },
  };
  const effect = createEffect as unknown as (
    compute: (previous: unknown) => unknown,
    effect: typeof handlers,
    // The server skips this effect, so in Solid 2 it must not reserve a hydration ID.
    options: {transparent: true},
  ) => void;
  effect(
    (previous) => {
      const value = read();
      if (previous !== handlers && previous !== APPLIED) return value;
      apply(value);
      return APPLIED;
    },
    handlers,
    {transparent: true},
  );
}
