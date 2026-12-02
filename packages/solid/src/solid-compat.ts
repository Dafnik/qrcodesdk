import {createEffect, createMemo} from 'solid-js';
import {version} from 'solid-js/package.json';

const isSolid1 = version.startsWith('1.');

export function createWrapperProps<T extends object, K extends keyof T>(props: T, ...keys: K[]) {
  const omitted = new Set<PropertyKey>(keys);
  return createMemo(() => {
    const attributes = Object.keys(props)
      .filter((key) => !omitted.has(key))
      .map((key) => [key, props[key as keyof T]]);
    return Object.fromEntries(attributes) as Omit<T, K>;
  });
}

export function createClientEffect<T>(read: () => T, apply: (value: T) => void) {
  if (typeof document === 'undefined') return;

  if (isSolid1) {
    const createLegacyEffect = createEffect as unknown as (effect: () => void) => void;
    createLegacyEffect(() => apply(read()));
  } else {
    // The server skips this effect, so it must not reserve a hydration ID on the client.
    createEffect(read, apply, {transparent: true});
  }
}

export function onClientMount(callback: () => void) {
  createClientEffect(() => undefined, callback);
}
