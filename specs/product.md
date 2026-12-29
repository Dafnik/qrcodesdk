# Product scope

## Why it exists

The JavaScript ecosystem has no modern, simple, framework-agnostic QR code library that does it all.
Existing libraries cover part of the job: one output format, one framework, or styling without
Micro QR. Developers end up combining several libraries with different option names and behavior.

QRCodeSDK replaces that with one typed API. The same payload, matrix options, and styling work for
every symbol type, output format, and framework.

## Who it is for

Application developers who need a QR code in a website, app, server, or script. They know their
framework, not the QR standard. A plain QR code should take one line and scan reliably. Everything
else is there when they look for it.

## Priorities

1. **Correct, scannable output.** A QR code that does not scan, or leads to the wrong place, is the
   worst bug this project can have.
2. **A simple, consistent API.** The same option means the same thing everywhere.
3. **Bundle size.** An application pays only for what it uses.
4. **No third-party runtime dependencies.** See
   [ADR 0040](../docs/adr/0040-write-our-own-encoders.md).
5. **Speed.**

Size ranks above speed when both cannot be had, but that is a decision for the maintainer. A change
that improves one must not quietly worsen the other.

Backwards compatibility is not a goal before `1.0`. Prefer the better API over the compatible one.

## Scope

| In scope                                                           | Not until someone needs it | Never                                                     |
| ------------------------------------------------------------------ | -------------------------- | --------------------------------------------------------- |
| Standard QR, Micro QR, and rMQR                                    | Raw binary segments        | Other barcodes, such as Aztec or Data Matrix              |
| SVG, Canvas, PNG, WebP, GIF, JPEG, and terminal text               | Structured append          | Camera access and scanning UI                             |
| Colors, shapes, finder and alignment styles, center images         | FNC1-based GS1 QR Code     | Hosted redirects, accounts, and scan analytics            |
| Payload helpers for open, widely scanned formats; GS1 Digital Link | Gradients                  | Frames, captions, background images, and animation        |
| Browsers, Node.js, Bun, React Native, and the supported frameworks | Decoding prepared images   | Helpers for proprietary or rarely scanned payload formats |

"Not until someone needs it" means a real request and its own spec first.

Frames, captions, and similar decoration can be added by the application around the QR code, so the
SDK does not need to draw them.
