import {ALLOW_EMPTY, resolveTextList, validateText} from './text';

export type QRCodeEmailPayload = {
  to: string | readonly string[];
  cc?: string | readonly string[];
  bcc?: string | readonly string[];
  subject?: string;
  body?: string;
};

/** Serializes an RFC 6068 `mailto:` URI. */
export function emailPayload(value: QRCodeEmailPayload): string {
  const recipients = resolveTextList('to', value.to);
  const query = [
    queryEntry(
      'cc',
      value.cc === undefined ? undefined : resolveTextList('cc', value.cc).join(','),
    ),
    queryEntry(
      'bcc',
      value.bcc === undefined ? undefined : resolveTextList('bcc', value.bcc).join(','),
    ),
    queryEntry('subject', value.subject),
    queryEntry('body', value.body),
  ].filter((entry): entry is string => entry !== undefined);

  return `mailto:${recipients.map(encodeEmailAddress).join(',')}${query.length ? `?${query.join('&')}` : ''}`;
}

function queryEntry(name: string, value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  validateText(name, value, ALLOW_EMPTY);
  return `${name}=${encodeURIComponent(value)}`;
}

function encodeEmailAddress(value: string): string {
  return encodeURIComponent(value).replace(/%40/g, '@');
}
