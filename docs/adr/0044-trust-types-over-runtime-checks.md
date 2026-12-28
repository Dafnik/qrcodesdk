# Trust types over runtime checks

QRCodeSDK is a TypeScript library, so Core checks at runtime only what TypeScript cannot express, such
as number ranges, color formats, and whether a payload fits. Checking everything twice adds bundle
size for every user to help the few who bypass the types.

## Considered options

- **Validate every option.** Releases before 0.0.5 did this. #119 brought part of it back for `mode`
  and `eci`, and #143 for the type of the payload. It gives JavaScript users better errors, at
  everyone's expense. [Known gaps](../../specs/README.md#known-gaps) lists the checks to remove.

## Consequences

JavaScript users and code that casts form values can get misleading errors or a wrong QR code. The
docs tell them to validate first. The CLI validates its own flags.
