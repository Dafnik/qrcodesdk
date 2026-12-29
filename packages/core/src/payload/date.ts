import {throwInvalidPayload} from './error';

/** Validates a `YYYY-MM-DD` date and returns it as `YYYYMMDD`. */
export function dateValue(field: string, value: string, original: string = value): string {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throwInvalidPayload(field, original, 'expected YYYY-MM-DD');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]!) {
    throwInvalidPayload(field, original, 'expected a valid Gregorian date in years 0001–9999');
  }
  return match[1]! + match[2]! + match[3]!;
}
