import {resolvePhoneNumber} from './phone';
import {resolveTextList, validateText} from './text';

export type QRCodeSMSPayload = {
  recipients: string | readonly string[];
  body?: string;
};

/** Serializes an RFC 5724 `sms:` URI. */
export function smsPayload(value: QRCodeSMSPayload): string {
  const recipients = resolveTextList('recipients', value.recipients).map((recipient) =>
    resolvePhoneNumber('recipients', recipient),
  );
  if (value.body === undefined) return `sms:${recipients.join(',')}`;
  validateText('body', value.body, {allowEmpty: true});
  return `sms:${recipients.join(',')}?body=${encodeURIComponent(value.body)}`;
}
