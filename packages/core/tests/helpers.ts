import type {QRCodeMatrix} from '../src/types';

/** Rows of a matrix, or of an internal square base matrix with `size` modules per side. */
export function toRows(
  matrix: ({width: number; height: number} | {size: number}) & {modules: ArrayLike<number>},
): number[][] {
  const [width, height] =
    'size' in matrix ? [matrix.size, matrix.size] : [matrix.width, matrix.height];
  return Array.from({length: height}, (_, y) =>
    Array.from({length: width}, (_, x) => matrix.modules[y * width + x]!),
  );
}

/** Creates a matrix with every module in the data role. */
export function fromRows(rows: readonly (readonly (0 | 1)[])[]): QRCodeMatrix {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    modules: rows.flat(),
    roles: Array<0>(rows.flat().length).fill(0),
  };
}

/** Values that are not a `mode`, including keys that every object inherits. */
export const INVALID_MODES = [
  'byte',
  'NUMERIC',
  '',
  'toString',
  'constructor',
  '__proto__',
  null,
  0,
  1,
  true,
  ['numeric'],
] as const;

const FIXTURE_ALPHABETS = {
  numeric: '0123456789',
  alphanumeric: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:',
  octet: Array.from({length: 0x7f - 0x20}, (_, index) => String.fromCharCode(0x20 + index)).join(
    '',
  ),
  kanji: 'あいうえおアイウエオ漢字日本語東京点茗中文ＱＲ',
} as const;

/**
 * Creates a deterministic, non-repeating payload from the mode's alphabet (printable ASCII for
 * octet mode, so `length` is also the byte length, and Kanji mode characters for Kanji mode). Mirrors `@repo/core-testing`, which core
 * cannot depend on.
 */
export function fixturePayload(
  mode: keyof typeof FIXTURE_ALPHABETS,
  length: number,
  seed = 1,
): string {
  const alphabet = FIXTURE_ALPHABETS[mode];
  // mulberry32
  let state = seed >>> 0;
  let payload = '';
  for (let index = 0; index < length; index++) {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    payload +=
      alphabet[Math.floor((((value ^ (value >>> 14)) >>> 0) / 4_294_967_296) * alphabet.length)];
  }
  return payload;
}

let shiftJISValues: Map<string, number> | undefined;

/**
 * Returns the 13-bit Kanji mode value of every character, derived from the platform's WHATWG
 * Shift_JIS decoder independently of the bundled table. The lowest value wins for duplicates.
 */
export function shiftJISKanjiValues(): ReadonlyMap<string, number> {
  if (shiftJISValues) return shiftJISValues;
  const decoder = new TextDecoder('shift_jis', {fatal: true});
  shiftJISValues = new Map();
  for (let code = 0x8140; code <= 0xebbf; code++) {
    const trail = code & 0xff;
    if ((code > 0x9ffc && code < 0xe040) || trail < 0x40 || trail === 0x7f || trail > 0xfc) {
      continue;
    }
    let character: string;
    try {
      character = decoder.decode(new Uint8Array([code >> 8, trail]));
    } catch {
      continue;
    }
    if (character.length !== 1 || character === '�' || shiftJISValues.has(character)) continue;
    const difference = code - (code < 0xe040 ? 0x8140 : 0xc140);
    shiftJISValues.set(character, (difference >> 8) * 0xc0 + (difference & 0xff));
  }
  return shiftJISValues;
}

export function kanjiModeValues(text: string): number[] {
  return Array.from(text, (character) => shiftJISKanjiValues().get(character)!);
}
