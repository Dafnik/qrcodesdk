import {throwInvalidPayload} from './error';

export type QRCodeGeoPayload = {
  latitude: number;
  longitude: number;
  altitude?: number;
  uncertainty?: number;
};

/** Serializes an RFC 5870 `geo:` URI. */
export function geoPayload(value: QRCodeGeoPayload): string {
  validateCoordinate('latitude', value.latitude, -90, 90);
  validateCoordinate('longitude', value.longitude, -180, 180);
  if (value.altitude !== undefined && !Number.isFinite(value.altitude)) {
    throwInvalidPayload('altitude', value.altitude, 'altitude must be finite');
  }
  if (
    value.uncertainty !== undefined &&
    (!Number.isFinite(value.uncertainty) || value.uncertainty < 0)
  ) {
    throwInvalidPayload(
      'uncertainty',
      value.uncertainty,
      'uncertainty must be non-negative and finite',
    );
  }

  const coordinates = [value.latitude, value.longitude, value.altitude]
    .filter((coordinate): coordinate is number => coordinate !== undefined)
    .map(formatDecimalLiteral)
    .join(',');
  return `geo:${coordinates}${value.uncertainty === undefined ? '' : `;u=${formatDecimalLiteral(value.uncertainty)}`}`;
}

function validateCoordinate(field: string, value: number, minimum: number, maximum: number): void {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throwInvalidPayload(field, value, `${field} must be from ${minimum} to ${maximum}`);
  }
}

function formatDecimalLiteral(value: number): string {
  const literal = String(value);
  const match = /^(-?)(\d+)(?:\.(\d+))?e([+-]?\d+)$/i.exec(literal);
  if (match === null) return literal;

  const sign = match[1]!;
  const integer = match[2]!;
  const fraction = match[3] ?? '';
  const exponentText = match[4]!;
  const digits = integer + fraction;
  const decimalIndex = integer.length + Number(exponentText);
  if (decimalIndex <= 0) return `${sign}0.${'0'.repeat(-decimalIndex)}${digits}`;
  if (decimalIndex >= digits.length) {
    return `${sign}${digits}${'0'.repeat(decimalIndex - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}
