import {urlValue} from './content-line';
import {dateValue} from './date';
import {throwInvalidPayload} from './error';

export type QRCodeGS1DigitalLinkPayload = {
  /**
   * The GTIN of the product with its check digit: 8, 12, 13, or 14 digits. Use a real GTIN that GS1
   * assigned to you or your customer.
   */
  gtin: string;
  /** Consumer product variant, AI (22): 1 to 20 characters. Only for products sold at retail. */
  variant?: string;
  /** Batch or lot number, AI (10): 1 to 20 characters. */
  batch?: string;
  /** Serial number, AI (21): 1 to 20 characters. */
  serial?: string;
  /**
   * Expiration date, AI (17), as `YYYY-MM-DD`. GS1 stores only two digits of the year, and readers
   * pick the century from the year of the scan: 49 years back to 50 years ahead. The helper does
   * not read the clock, so it cannot reject a date outside that range.
   */
  expiry?: string;
  /** Best before date, AI (15), as `YYYY-MM-DD`. The same year range applies as for `expiry`. */
  bestBefore?: string;
  /**
   * The absolute HTTP(S) URL that the product data is appended to. It may have a path, but no query
   * or fragment. Defaults to `https://id.gs1.org`.
   */
  domain?: string;
};

/** Serializes an uncompressed GS1 Digital Link URI (GS1 Digital Link Standard: URI Syntax 1.7.0). */
export function gs1DigitalLinkPayload(value: QRCodeGS1DigitalLinkPayload): string {
  // The standard fixes the order of the path, and sorts the query by application identifier.
  const path =
    `/01/${gtinValue(value.gtin)}` +
    qualifier('variant', '22', value.variant) +
    qualifier('batch', '10', value.batch) +
    qualifier('serial', '21', value.serial);
  const query = [
    dateAttribute('bestBefore', '15', value.bestBefore),
    dateAttribute('expiry', '17', value.expiry),
  ].filter(Boolean);
  const domain = value.domain === undefined ? 'https://id.gs1.org' : domainValue(value.domain);
  return domain + path + (query.length ? `?${query.join('&')}` : '');
}

function gtinValue(value: string): string {
  if (typeof value !== 'string' || !/^(\d{8}|\d{12,14})$/.test(value)) {
    throwInvalidPayload('gtin', value, 'expected 8, 12, 13, or 14 digits');
  }
  const digits = value.padStart(14, '0');
  let sum = 0;
  for (let index = 0; index < 14; index++) sum += Number(digits[index]) * (index % 2 ? 1 : 3);
  if (sum % 10) throwInvalidPayload('gtin', value, 'the check digit does not match');
  return digits;
}

function qualifier(field: string, identifier: string, value: string | undefined): string {
  if (value === undefined) return '';
  // GS1 AI encodable character set 82. `%-?` includes the digits.
  if (typeof value !== 'string' || !/^[!"%-?A-Z_a-z]{1,20}$/.test(value)) {
    throwInvalidPayload(field, value, 'expected 1 to 20 characters from GS1 character set 82');
  }
  // URL parsers remove these path segments, even when they are percent-encoded.
  if (value === '.' || value === '..') {
    throwInvalidPayload(field, value, 'a URL path cannot contain "." or ".." as a value');
  }
  // `encodeURIComponent` keeps `!'()*`, which GS1 requires to be percent-encoded.
  const encoded = encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `/${identifier}/${encoded}`;
}

function dateAttribute(field: string, identifier: string, value: string | undefined): string {
  return value === undefined ? '' : `${identifier}=${dateValue(field, value).slice(2)}`;
}

function domainValue(value: string): string {
  // Checked before anything else can put the password of `https://user:password@host` in an error.
  if (typeof value === 'string' && /^[^:]*:[/\\]*[^/\\?#]*@/.test(value)) {
    throwInvalidPayload('domain', '[REDACTED]', 'a user name or password is not allowed');
  }
  const url = urlValue('domain', value);
  // The host, port, and path that RFC 3986 and the GS1 grammar allow. URL parsers accept more.
  if (
    !/^https?:\/\/(\[[\dA-F:.]+\]|[\w.~!$&'()*+,;=-]+)(:\d+)?(\/([\w.~!$&'()*+,;=:@-]|%[\dA-F]{2})*)*$/i.test(
      url,
    )
  ) {
    throwInvalidPayload(
      'domain',
      value,
      'expected a valid host and path without a query or a fragment',
    );
  }
  return url.replace(/\/$/, '');
}
