# Trust types over runtime checks

QRCodeSDK is a TypeScript library, so Core checks at runtime only what TypeScript cannot express, such
as number ranges, color formats, and whether a payload fits. Checking everything twice adds bundle
size for every user to help the few who bypass the types.

## Exception: input of the builder and the payload helpers

The builder checks its payload and matrix options, including the options of `microQR()` and `rMQR()`,
and the payload helpers check their fields, although the types cover them. Without these checks, a
wrong value often gives a wrong QR code instead of an error:

- `version: 41` and `mask: 9` return an invalid code, and `eci: 'false'` turns ECI on.
- An object as the payload is encoded as `[object Object]`.
- `errorCorrectionLevel: 'h'` reports `PAYLOAD_TOO_LARGE`, which hides the cause.
- `wifiPayload()` writes `encryption: 'wpa2'` into the payload, and `calendarPayload()` turns
  `allDay: 'false'` into an all-day event.

Correct, scannable output ranks above bundle size, and the checks are cheap, minified and gzipped:

- In a 7,513 B bundle that renders a standard QR code to SVG, the checks of `mode`, `eci`, `version`,
  `mask`, and `errorCorrectionLevel` cost about 146 B and the payload type check about 14 B.
- In the payload helpers that were measured, they cost from 9 B in `emailPayload()` to 89 B in
  `wifiPayload()`. Only applications that import a helper pay for them.

## Considered options

- **Validate every option.** Releases before 0.0.5 did this. It gives JavaScript users better errors,
  at everyone's expense.
- **Trust the types for this input too.** Releases 0.0.5 and 0.0.6 did this for most builder
  input. #101, #119, and #143 brought the checks back.

## Consequences

Outside the exception, JavaScript users and code that casts form values can get misleading errors or
wrong output. The docs tell them to validate first. The CLI validates its own flags.
