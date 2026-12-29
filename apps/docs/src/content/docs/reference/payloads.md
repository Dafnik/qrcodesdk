---
title: Payload helpers
description: Serialize typed contact, calendar, email, phone, SMS, geographic, Wi-Fi, and GS1 Digital Link values for qrcode().
docType: reference

related:
  - ./builder.mdx
  - ./errors.md
---

Payload helpers turn contact, calendar, Wi-Fi, and other data into the text that scanners
understand. Pass the result to `qrcode()` or a component. Which formats a scanner recognizes depends
on the app and device.

```ts
import {qrcode} from '@qrcodesdk/core';
import {wifiPayload} from '@qrcodesdk/core/payload';

const matrix = qrcode(
  wifiPayload({
    ssid: 'Office Wi-Fi',
    password: 'correct horse battery staple',
  }),
).matrix();
```

## Use with framework components

Import the helper from your framework package:

```tsx
import {QRCodeSVG, type QRCodeSVGOptions, wifiPayload} from '@qrcodesdk/react';

const payload = wifiPayload({ssid: 'Office Wi-Fi', password: 'correct horse battery staple'});
const options: QRCodeSVGOptions = {accessibility: {ariaLabel: 'Scan to join Office Wi-Fi'}};

export function WiFiQRCode() {
  return <QRCodeSVG payload={payload} options={options} />;
}
```

In a Next.js Server Component, import the helper from `@qrcodesdk/react/payload`. See
[Next.js](/packages/react/#nextjs).

Helpers throw `INVALID_PAYLOAD` when you call them, not when the component renders. For user input,
call them in a `try`/`catch`.

## Available helpers

| Helper                  | Input type                    | Output convention            |
| ----------------------- | ----------------------------- | ---------------------------- |
| `vcardPayload`          | `QRCodeVCardPayload`          | vCard 3.0                    |
| `calendarPayload`       | `QRCodeCalendarPayload`       | iCalendar 2.0 with one event |
| `emailPayload`          | `QRCodeEmailPayload`          | RFC 6068 `mailto`            |
| `phonePayload`          | `QRCodePhonePayload`          | RFC 3966 `tel`               |
| `smsPayload`            | `QRCodeSMSPayload`            | RFC 5724 `sms`               |
| `geoPayload`            | `QRCodeGeoPayload`            | RFC 5870 `geo`               |
| `wifiPayload`           | `QRCodeWiFiPayload`           | Wi-Fi QR payload             |
| `gs1DigitalLinkPayload` | `QRCodeGS1DigitalLinkPayload` | GS1 Digital Link URI 1.7.0   |

```ts
import {emailPayload, geoPayload, phonePayload, smsPayload} from '@qrcodesdk/core/payload';

emailPayload({
  to: 'hello@example.com',
  subject: 'Hello',
  body: 'Sent from a QR code',
});

phonePayload({number: '+1-201-555-0123', extension: '456'});
smsPayload({recipients: '+12015550123', body: 'Meet at 10?'});
geoPayload({latitude: 48.2082, longitude: 16.3738});
```

## Email fields

| Field     | Type                          | Required | Meaning                         |
| --------- | ----------------------------- | -------- | ------------------------------- |
| `to`      | `string \| readonly string[]` | Yes      | One or more recipient addresses |
| `cc`      | `string \| readonly string[]` | No       | Copy recipients                 |
| `bcc`     | `string \| readonly string[]` | No       | Blind-copy recipients           |
| `subject` | `string`                      | No       | Subject line; may be empty      |
| `body`    | `string`                      | No       | Message body; may be empty      |

The helper does not check whether an address is valid. `subject` and `body` cannot contain line breaks.

## Phone fields

| Field       | Type     | Required | Meaning                                                                                       |
| ----------- | -------- | -------- | --------------------------------------------------------------------------------------------- |
| `number`    | `string` | Yes      | Phone number containing digits, an optional leading `+`, and separators `(`, `)`, `.`, or `-` |
| `extension` | `string` | No       | One or more digits                                                                            |

## SMS fields

| Field        | Type                          | Required | Meaning                                                         |
| ------------ | ----------------------------- | -------- | --------------------------------------------------------------- |
| `recipients` | `string \| readonly string[]` | Yes      | One or more phone numbers using the phone helper's number rules |
| `body`       | `string`                      | No       | Message body; may be empty                                      |

`body` cannot contain line breaks.

## Geographic fields

| Field         | Type     | Required | Meaning                                        |
| ------------- | -------- | -------- | ---------------------------------------------- |
| `latitude`    | `number` | Yes      | Latitude in degrees from `-90` through `90`    |
| `longitude`   | `number` | Yes      | Longitude in degrees from `-180` through `180` |
| `altitude`    | `number` | No       | Altitude in meters                             |
| `uncertainty` | `number` | No       | Uncertainty in meters                          |

## Wi-Fi fields

| Field        | Type                         | Required | Meaning                                                               |
| ------------ | ---------------------------- | -------- | --------------------------------------------------------------------- |
| `ssid`       | `string`                     | Yes      | Non-empty network name                                                |
| `password`   | `string`                     | No       | Network password; may be empty                                        |
| `encryption` | `'WPA' \| 'WEP' \| 'nopass'` | No       | Defaults to `'WPA'` when `password` is supplied, otherwise `'nopass'` |
| `hidden`     | `boolean`                    | No       | Set it to `true` when the network does not broadcast its name         |

`'WPA'` and `'WEP'` require a password, and `'nopass'` rejects one.

## GS1 Digital Link

A GS1 Digital Link is a web URL that contains product data. GS1 uses it for
[QR codes on retail products](https://ref.gs1.org/sme-guidance/solution-provider-2d-readiness/).

```ts
import {gs1DigitalLinkPayload} from '@qrcodesdk/core/payload';

gs1DigitalLinkPayload({gtin: '09506000134352', batch: 'ABC123', expiry: '2027-12-31'});
// https://id.gs1.org/01/09506000134352/10/ABC123?17=271231
```

| Field        | Type     | Required | Meaning                                                                             |
| ------------ | -------- | -------- | ----------------------------------------------------------------------------------- |
| `gtin`       | `string` | Yes      | GTIN with its check digit: 8, 12, 13, or 14 digits, padded to 14 with leading zeros |
| `variant`    | `string` | No       | Consumer product variant, AI (22), only for products sold at retail                 |
| `batch`      | `string` | No       | Batch or lot number, AI (10)                                                        |
| `serial`     | `string` | No       | Serial number, AI (21)                                                              |
| `expiry`     | `string` | No       | Expiration date as `YYYY-MM-DD`, AI (17)                                            |
| `bestBefore` | `string` | No       | Best before date as `YYYY-MM-DD`, AI (15)                                           |
| `domain`     | `string` | No       | Absolute HTTP(S) URL before the product data. Defaults to `https://id.gs1.org`      |

- **Use a real GTIN that is assigned to your product.** The helper checks only the check digit. The
  GTINs in these examples are for documentation. A product sold at retail has a GTIN-8, GTIN-12, or
  GTIN-13. A GTIN-14 is for groupings, such as a case.
- `variant`, `batch`, and `serial` accept 1 to 20 ASCII letters, digits, and
  `! " % & ' ( ) * + , - . / : ; < = > ? _`.
- `domain` may have a path, such as `https://example.com/products`, but no query or fragment.
- GS1 stores only two digits of the year. Readers assume a year from 49 years back to 50 years ahead.

The rules come from the
[GS1 Digital Link URI Syntax](https://ref.gs1.org/standards/digital-link/uri-syntax/1.7.0/) 1.7.0 and
the [GS1 General Specifications](https://ref.gs1.org/standards/genspecs/) 26.0.

## Contacts

| Field           | Type                            | Required | Meaning                       |
| --------------- | ------------------------------- | -------- | ----------------------------- |
| `formattedName` | `string`                        | Yes      | Display name                  |
| `name`          | `QRCodeVCardName`               | No       | Name in parts                 |
| `organization`  | `string`                        | No       | Organization name             |
| `title`         | `string`                        | No       | Job title                     |
| `phones`        | `readonly QRCodeVCardPhone[]`   | No       | Phone numbers                 |
| `emails`        | `readonly QRCodeVCardEmail[]`   | No       | Email addresses               |
| `addresses`     | `readonly QRCodeVCardAddress[]` | No       | Postal addresses              |
| `url`           | `string`                        | No       | Absolute HTTP(S) URL          |
| `note`          | `string`                        | No       | Text, may contain line breaks |

| Type                 | Fields                                                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `QRCodeVCardName`    | `familyName`, `givenName`, `additionalNames`, `honorificPrefix`, `honorificSuffix`; at least one                                               |
| `QRCodeVCardPhone`   | `number`, and `type`: `'home'`, `'work'`, `'cell'`, or `'fax'`                                                                                 |
| `QRCodeVCardEmail`   | `address`, and `type`: `'home'` or `'work'`                                                                                                    |
| `QRCodeVCardAddress` | `postOfficeBox`, `extendedAddress`, `streetAddress`, `locality`, `region`, `postalCode`, `country`; at least one. `type`: `'home'` or `'work'` |

Every `type` is optional. Phone numbers may contain digits, a leading `+`, spaces, and `().-`, but no
extension.

## Calendar events

The payload contains one event.

| Field         | Type      | Required | Meaning                                  |
| ------------- | --------- | -------- | ---------------------------------------- |
| `uid`         | `string`  | Yes      | Globally unique identifier of the event  |
| `timestamp`   | `string`  | Yes      | When you created the event data          |
| `summary`     | `string`  | Yes      | Event title                              |
| `allDay`      | `boolean` | No       | `true` for an event without times        |
| `start`       | `string`  | Yes      | Inclusive start                          |
| `end`         | `string`  | Yes      | Exclusive end, strictly later than start |
| `location`    | `string`  | No       | Event location                           |
| `description` | `string`  | No       | Text, may contain line breaks            |
| `url`         | `string`  | No       | Absolute HTTP(S) URL                     |

- Dates with a time use `YYYY-MM-DDTHH:mm:ssZ` or an offset, such as `2026-12-01T10:00:00+01:00`.
  They are converted to UTC.
- With `allDay: true`, `start` and `end` use `YYYY-MM-DD`. The end is exclusive: a one-day event on
  December 25 ends on December 26.

## Contact and calendar examples

:::caution[Test with your scanners]
QRCodeSDK follows the vCard 3.0 and iCalendar 2.0 formats, but has not been tested with the contact and
calendar import of phone cameras. Micro QR codes are too small for these payloads.
:::

```ts
import {qrcode} from '@qrcodesdk/core';
import {calendarPayload, vcardPayload} from '@qrcodesdk/core/payload';

const contact = vcardPayload({
  formattedName: 'Zoë Müller',
  name: {givenName: 'Zoë', familyName: 'Müller'},
  phones: [{number: '+43 1 5550123', type: 'work'}],
  emails: [{address: 'zoe@example.com', type: 'work'}],
  note: 'First line\nSecond line',
});

const meeting = calendarPayload({
  uid: 'meeting-20261201@example.com',
  timestamp: '2026-11-14T12:00:00Z',
  summary: 'Project meeting',
  start: '2026-12-01T10:00:00+01:00',
  end: '2026-12-01T11:00:00+01:00',
});

const holiday = calendarPayload({
  uid: 'holiday-20261225@example.com',
  timestamp: '2026-11-14T12:00:00Z',
  summary: 'Holiday',
  allDay: true,
  start: '2026-12-25',
  end: '2026-12-26',
});

qrcode(contact).matrix();
```
