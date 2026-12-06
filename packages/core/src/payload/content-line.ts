import {getUTF8ByteLength} from '../utf8';
import {throwInvalidPayload} from './error';
import {ALLOW_LINE_BREAKS, REQUIRE_CONTENT, validateText} from './text';

/**
 * TEXT (RFC 6350 and RFC 5545) with a non-whitespace character, or empty when `rules` includes
 * `ALLOW_EMPTY`.
 */
export function textValue(field: string, value: string, rules = 0): string {
  validateText(field, value, REQUIRE_CONTENT | ALLOW_LINE_BREAKS | rules);
  return escapeText(value);
}

/** TEXT for single-line values (display names, identifiers, email addresses). */
export function singleLineTextValue(field: string, value: string): string {
  validateText(field, value, REQUIRE_CONTENT);
  return escapeText(value);
}

export function urlValue(field: string, value: string): string {
  validateText(field, value, REQUIRE_CONTENT);
  if (/\s/u.test(value)) throwInvalidPayload(field, value, 'URLs must not contain raw whitespace');
  const URLConstructor = (
    globalThis as unknown as {
      URL?: new (input: string) => {protocol: string; href: string};
    }
  ).URL;
  if (typeof URLConstructor !== 'function') {
    throw new TypeError('Payload URL fields require the standard URL API');
  }
  let url: {protocol: string; href: string};
  try {
    url = new URLConstructor(value);
  } catch {
    throwInvalidPayload(field, value, 'expected an absolute HTTP(S) URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throwInvalidPayload(field, value, 'expected an absolute HTTP(S) URL');
  }
  return url.href;
}

export function contentLines(lines: readonly string[]): string {
  return (
    lines
      .map((line) => {
        let result = '';
        let width = 0;
        for (const character of line) {
          const bytes = getUTF8ByteLength(character.codePointAt(0)!);
          if (width + bytes > 75) {
            result += '\r\n ';
            width = 1;
          }
          result += character;
          width += bytes;
        }
        return result;
      })
      .join('\r\n') + '\r\n'
  );
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&');
}
