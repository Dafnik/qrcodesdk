import {throwInvalidPayload} from './error';
import {validateText} from './text';

export type QRCodeWiFiEncryption = 'WPA' | 'WEP' | 'nopass';

export type QRCodeWiFiPayload = {
  ssid: string;
  password?: string;
  encryption?: QRCodeWiFiEncryption;
  hidden?: boolean;
};

const ENCRYPTIONS: readonly unknown[] = ['WPA', 'WEP', 'nopass'] satisfies QRCodeWiFiEncryption[];

/** Serializes a `WIFI:` network configuration. */
export function wifiPayload(value: QRCodeWiFiPayload): string {
  validateText('ssid', value.ssid);
  if (value.password !== undefined) validateText('password', value.password, {allowEmpty: true});
  if (value.encryption !== undefined && !ENCRYPTIONS.includes(value.encryption)) {
    throwInvalidPayload('encryption', value.encryption, 'expected WPA, WEP, or nopass');
  }
  if (value.hidden !== undefined && typeof value.hidden !== 'boolean') {
    throwInvalidPayload('hidden', value.hidden, 'expected a boolean');
  }

  const encryption = value.encryption ?? (value.password === undefined ? 'nopass' : 'WPA');
  if (encryption === 'nopass' && value.password !== undefined) {
    throwInvalidPayload(
      'password',
      value.password,
      'open Wi-Fi networks cannot include a password',
    );
  }
  if (encryption !== 'nopass' && value.password === undefined) {
    throwInvalidPayload('password', value.password, 'encrypted Wi-Fi networks require a password');
  }

  const fields = [`T:${encryption}`, `S:${escapeWiFiValue(value.ssid)}`];
  if (value.password !== undefined) fields.push(`P:${escapeWiFiValue(value.password)}`);
  if (value.hidden !== undefined) fields.push(`H:${String(value.hidden)}`);
  return `WIFI:${fields.join(';')};;`;
}

function escapeWiFiValue(value: string): string {
  return value.replace(/([\\;,:"'])/g, '\\$1');
}
