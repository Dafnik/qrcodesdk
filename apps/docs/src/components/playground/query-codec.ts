import type {QRCodeColor} from '@qrcodesdk/core';

import {colorsEqual, isOneOf, isQRCodeColor} from '../../utils/qrcode-values.ts';

/** Converts one option value to and from a query parameter value. */
export interface QueryCodec<T> {
  /** Parses a present parameter, returning `fallback` for an invalid value. */
  parse(raw: string, fallback: T | undefined): T | undefined;
  /** Returns the parameter value, or `undefined` to remove the parameter. */
  serialize(value: T, defaultValue: T | undefined): string | undefined;
}

/** One query parameter bound to one option. */
export interface QueryField<O> {
  readonly key: string;
  read(params: URLSearchParams, fallback: O, target: O, options: QueryReadOptions): void;
  write(params: URLSearchParams, options: O, defaults: O | undefined, prefix: string): void;
}

export interface QueryReadOptions {
  readonly prefix?: string;
  /** Parameters that fail this check keep the fallback value. */
  readonly accept?: (raw: string) => boolean;
}

/**
 * Returns a field factory for options of type `O`. Each field maps a query parameter to an option
 * property, which is removed when the parsed value is `undefined`.
 */
export function queryFields<O extends object>() {
  return <K extends keyof O & string>(
    key: string,
    property: K,
    codec: QueryCodec<Exclude<O[K], undefined>>,
  ): QueryField<O> => ({
    key,
    read(params, fallback, target, {prefix = '', accept}) {
      const raw = params.get(prefix + key);
      const fallbackValue = fallback[property] as Exclude<O[K], undefined> | undefined;
      const value =
        raw === null || (accept && !accept(raw)) ? fallbackValue : codec.parse(raw, fallbackValue);
      if (value === undefined) delete target[property];
      else target[property] = value;
    },
    write(params, options, defaults, prefix) {
      const value = options[property] as Exclude<O[K], undefined> | undefined;
      const defaultValue = defaults?.[property] as Exclude<O[K], undefined> | undefined;
      const serialized = value === undefined ? undefined : codec.serialize(value, defaultValue);
      if (serialized === undefined) params.delete(prefix + key);
      else params.set(prefix + key, serialized);
    },
  });
}

/** Reads every field into a copy of `fallback`. */
export function readQuery<O extends object>(
  fields: readonly QueryField<O>[],
  params: URLSearchParams,
  fallback: O,
  options: QueryReadOptions = {},
): O {
  const target = {...fallback};
  for (const field of fields) field.read(params, fallback, target, options);
  return target;
}

/**
 * Writes every field, removing parameters of unset values and, when `defaults` is passed, of values
 * that equal the defaults. Other parameters remain.
 */
export function writeQuery<O extends object>(
  fields: readonly QueryField<O>[],
  params: URLSearchParams,
  options: O,
  defaults: O | undefined,
  prefix = '',
): URLSearchParams {
  for (const field of fields) field.write(params, options, defaults, prefix);
  return params;
}

function omitDefault<T>(value: T, defaultValue: T | undefined): string | undefined {
  return value === defaultValue ? undefined : String(value);
}

/** Any string, including an empty one. */
export const text: QueryCodec<string> = {
  parse: (raw) => raw,
  serialize: omitDefault,
};

/** A string that is unset when empty. */
export const optionalText: QueryCodec<string> = {
  parse: (raw) => (raw === '' ? undefined : raw),
  serialize: (value, defaultValue) => (value === '' ? undefined : omitDefault(value, defaultValue)),
};

/** `true` or `false`. A false flag is never written, because it is the unset value. */
export const flag: QueryCodec<boolean> = {
  parse: (raw, fallback) => (raw === 'true' ? true : raw === 'false' ? false : fallback),
  serialize: (value, defaultValue) => omitDefault(value, defaultValue ?? false),
};

/** One of `values`. `aliases` maps former values to current ones. */
export function oneOf<const T extends string>(
  values: readonly T[],
  aliases: Readonly<Record<string, T>> = {},
): QueryCodec<T> {
  return {
    parse: (raw, fallback) => {
      const value = aliases[raw] ?? raw;
      return isOneOf(values, value) ? value : fallback;
    },
    serialize: omitDefault,
  };
}

/** A non-negative safe integer written in decimal digits that passes `guard`. */
export function integer<T extends number = number>(
  guard?: (value: number) => value is T,
): QueryCodec<T> {
  return {
    parse: (raw, fallback) => {
      const value = Number(raw);
      const valid = /^\d+$/.test(raw) && Number.isSafeInteger(value) && (guard?.(value) ?? true);
      return valid ? (value as T) : fallback;
    },
    serialize: omitDefault,
  };
}

/**
 * An RGB or RGBA hex color, lowercased. It is written without the leading `#`, which would be
 * encoded as `%23`; both forms are read.
 */
export const color: QueryCodec<QRCodeColor> = {
  parse: (raw, fallback) => {
    const value = raw.startsWith('#') ? raw : `#${raw}`;
    return isQRCodeColor(value) ? (value.toLowerCase() as QRCodeColor) : fallback;
  },
  serialize: (value, defaultValue) =>
    !isQRCodeColor(value) || colorsEqual(value, defaultValue)
      ? undefined
      : value.slice(1).toLowerCase(),
};
