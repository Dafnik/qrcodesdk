import {invalidPayload} from '../options';

/**
 * Throws `INVALID_PAYLOAD` for one field of a payload helper. The reason starts in lowercase, and
 * passwords are redacted from the details.
 */
export function throwInvalidPayload(field: string, value: unknown, reason: string): never {
  throw invalidPayload({field, value: field === 'password' ? '[REDACTED]' : value, reason}, reason);
}
