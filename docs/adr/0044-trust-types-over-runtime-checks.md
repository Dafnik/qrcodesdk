# Trust types over runtime checks

QRCodeSDK is a TypeScript library, so Core checks at runtime only what TypeScript cannot express, such
as number ranges, color formats, and whether a payload fits. Checking everything twice adds bundle
size for every user to help the few who bypass the types.

The payload type is the exception. #143 added a check for it, because `undefined` data produced a code
that scanned as "undefined".

## Considered options

- **Validate every option.** Releases before 0.0.5 did this, and #119 brought part of it back for
  `mode` and `eci`. It gives JavaScript users better errors, at everyone's expense.

## Consequences

JavaScript users and code that casts form values can get misleading errors or a wrong QR code. The
docs tell them to validate first. The CLI validates its own flags.
