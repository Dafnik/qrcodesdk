import {contentLines, singleLineTextValue, textValue, urlValue} from './content-line';
import {throwInvalidPayload} from './error';
import {resolvePhoneNumber} from './phone';
import {ALLOW_EMPTY, validateObject} from './text';

export type QRCodeVCardName = {
  familyName?: string;
  givenName?: string;
  additionalNames?: string;
  honorificPrefix?: string;
  honorificSuffix?: string;
};

export type QRCodeVCardPhone = {
  number: string;
  type?: 'home' | 'work' | 'cell' | 'fax';
};

export type QRCodeVCardEmail = {
  address: string;
  type?: 'home' | 'work';
};

export type QRCodeVCardAddress = {
  type?: 'home' | 'work';
  postOfficeBox?: string;
  extendedAddress?: string;
  streetAddress?: string;
  locality?: string;
  region?: string;
  postalCode?: string;
  country?: string;
};

export type QRCodeVCardPayload = {
  formattedName: string;
  name?: QRCodeVCardName;
  organization?: string;
  title?: string;
  phones?: readonly QRCodeVCardPhone[];
  emails?: readonly QRCodeVCardEmail[];
  addresses?: readonly QRCodeVCardAddress[];
  url?: string;
  note?: string;
};

const NAME_FIELDS = [
  'familyName',
  'givenName',
  'additionalNames',
  'honorificPrefix',
  'honorificSuffix',
] as const;
const ADDRESS_FIELDS = [
  'postOfficeBox',
  'extendedAddress',
  'streetAddress',
  'locality',
  'region',
  'postalCode',
  'country',
] as const;

/** Serializes a vCard 3.0 contact (RFC 2426). */
export function vcardPayload(value: QRCodeVCardPayload): string {
  const name = value.name === undefined ? ';;;;' : structured(value.name, NAME_FIELDS, 'name');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${name}`,
    `FN:${singleLineTextValue('formattedName', value.formattedName)}`,
  ];
  if (value.organization !== undefined)
    lines.push(`ORG:${textValue('organization', value.organization)}`);
  if (value.title !== undefined) lines.push(`TITLE:${textValue('title', value.title)}`);
  value.phones?.forEach((phone, index) => {
    const field = `phones[${index}]`;
    validateObject(field, phone);
    const number = resolvePhoneNumber(`${field}.number`, phone.number, true);
    const type = typeParameter(phone.type, ['home', 'work', 'cell', 'fax'], `${field}.type`);
    lines.push(`TEL${type}:${number}`);
  });
  value.emails?.forEach((email, index) => {
    const field = `emails[${index}]`;
    validateObject(field, email);
    const type = typeParameter(email.type, ['home', 'work'], `${field}.type`, ',');
    const address = singleLineTextValue(`${field}.address`, email.address);
    lines.push(`EMAIL;TYPE=INTERNET${type}:${address}`);
  });
  value.addresses?.forEach((address, index) => {
    const field = `addresses[${index}]`;
    validateObject(field, address);
    const type = typeParameter(address.type, ['home', 'work'], `${field}.type`);
    lines.push(`ADR${type}:${structured(address, ADDRESS_FIELDS, field)}`);
  });
  if (value.url !== undefined) lines.push(`URL:${urlValue('url', value.url)}`);
  if (value.note !== undefined) lines.push(`NOTE:${textValue('note', value.note, ALLOW_EMPTY)}`);
  lines.push('END:VCARD');
  return contentLines(lines);
}

function structured<T extends object>(value: T, keys: readonly (keyof T)[], field: string): string {
  validateObject(field, value);
  let hasContent = false;
  const components = keys.map((key) => {
    const component = value[key] as string | undefined;
    if (component === undefined) return '';
    // textValue rejects whitespace-only components, so any non-empty component has content.
    const escaped = textValue(`${field}.${String(key)}`, component, ALLOW_EMPTY);
    if (component !== '') hasContent = true;
    return escaped;
  });
  if (!hasContent)
    throwInvalidPayload(field, value, 'at least one non-whitespace component is required');
  return components.join(';');
}

/**
 * Returns `prefix` and the uppercase vCard TYPE value, or the empty string when no type was
 * supplied.
 */
function typeParameter(
  value: string | undefined,
  allowed: readonly string[],
  field: string,
  prefix = ';TYPE=',
): string {
  if (value === undefined) return '';
  if (!allowed.includes(value)) throwInvalidPayload(field, value, 'unsupported property type');
  return prefix + value.toUpperCase();
}
