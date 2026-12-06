import {throwInvalidPayload} from './error';
import {ALLOW_EMPTY, validateText} from './text';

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
  if (value.password !== undefined) validateText('password', value.password, ALLOW_EMPTY);
  if (value.encryption !== undefined && !ENCRYPTIONS.includes(value.encryption)) {
    throwInvalidPayload('encryption', value.encryption, 'expected WPA, WEP, or nopass');
  }
  if (value.hidden !== undefined && typeof value.hidden !== 'boolean') {
    throwInvalidPayload('hidden', value.hidden, 'expected a boolean');
  }

  const encryption = value.encryption ?? (value.password === undefined ? 'nopass' : 'WPA');
  // Open networks must not have a password, and encrypted networks must have one.
  const open = encryption === 'nopass';
  if (open !== (value.password === undefined)) {
    throwInvalidPayload(
      'password',
      value.password,
      open
        ? 'open Wi-Fi networks cannot include a password'
        : 'encrypted Wi-Fi networks require a password',
    );
  }

  let result = `WIFI:T:${encryption};S:${escapeWiFiValue(value.ssid)};`;
  if (value.password !== undefined) result += `P:${escapeWiFiValue(value.password)};`;
  if (value.hidden !== undefined) result += `H:${value.hidden};`;
  return `${result};`;
}

function escapeWiFiValue(value: string): string {
  return value.replace(/([\\;,:"'])/g, '\\$1');
}
