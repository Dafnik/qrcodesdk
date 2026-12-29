# Generation contract

## Payloads

A payload is a string or a non-negative safe integer that goes into one symbol, or into one
[structured append](#structured-append) sequence. The empty string and `0` are valid.

[Payload helpers](../CONTEXT.md#language) turn fields into a payload string. They are plain functions
in `@qrcodesdk/core/payload`, not builder methods, so the builder does not grow with every format.
Add a helper only for an open format with a stable specification, or a documented convention that
major scanners implement.

`gs1DigitalLinkPayload()` writes a GS1 Digital Link: a web URL in an ordinary QR code. This is not the
GS1 QR Code, which marks GS1 element strings with FNC1 and is
[out of scope](./product.md#scope). The helper covers trade items (GTIN) only and:

- writes the uncompressed form, which GS1 requires in QR codes;
- rejects a wrong check digit and characters or lengths that GS1 does not allow. It cannot check
  how a GTIN may be used, such as a variant only on products sold at retail;
- rejects `.` and `..` as values, because URL parsers drop them from a path;
- does not check the century of a date. GS1 readers derive it from the year of the scan, and the
  output of Core must not depend on the clock.

## Encoding

- **Mode.** `auto` encodes the whole payload in the one mode that fits best. Splitting it into mixed
  segments makes smaller codes but needs the opt-in `automaticSegmenter`.
- **Kanji.** Needs the opt-in Shift JIS table. It accepts only characters that decode back unchanged.
- **Text.** Everything else is encoded as UTF-8. The UTF-8 marker (ECI) is off by default. See
  [ADR 0045](../docs/adr/0045-keep-the-utf-8-marker-opt-in.md).
- **ECI and Kanji.** A symbol with the ECI has no Kanji segments. The ECI applies until the end of the
  symbol (ISO/IEC 18004:2015 section 7.4.2.4), so scanners read the Shift JIS bytes after it as UTF-8,
  and those before it as ISO/IEC 8859-1. The automatic segmenter uses octet or Kanji segments,
  whichever is shorter, and a custom segmenter that returns both is rejected.
- **Error correction.** Defaults to `M`. The SDK never raises it on its own, not even for a center
  image.

## Symbols

Standard QR is the default. Micro QR and rMQR are selected with the `symbol` matrix option or
`.symbol()`. A symbol owns its version and mask, so the standard options for those, the segmenter, and
ECI do not apply.

- The smallest symbol that fits is used unless a version is pinned.
- Micro QR M1 only detects errors, so it is used only when requested.
- `microQR({fallback: true})` returns a standard QR code when no Micro QR code fits. Without it, the
  payload is rejected. The SDK never switches symbol types silently.

## Structured append

`structuredAppend()` splits one payload across up to 16 standard QR codes. Each part carries a symbol
that generates its code, so the builder, the matrix options, and the components do not know about it.
A new matrix option would cost every application more.

- The caller sets the number of codes or their version. There is no default, because the SDK cannot
  know how large a code may be. All codes have the same version.
- The options that affect the split belong to `structuredAppend()`. A symbol rejects another payload
  and conflicting matrix options, because the codes would no longer belong together.
- The whole payload is segmented and encoded, and then divided. This runs again only when the version
  search reaches a version with other segment header lengths (10 and 27). A character is never split,
  so every code decodes on its own.
- The result is always a valid sequence. A payload that needs one code gives a plain QR code, and one
  with fewer characters than requested codes gives one code per character.
- The header comes first, then the ECI, which every code repeats. The parity covers the encoded data
  bytes, with Shift JIS bytes for Kanji (ISO/IEC 18004:2015 sections 7.4.2.4 and 8).
- An ECI and Kanji segments are never combined: the ECI would also apply to the Shift JIS bytes.
  With `eci`, the segmenter therefore gets no Kanji table.
- Decoders return the codes separately. The application that scans them joins the texts.

## Builder and matrix

The builder is immutable. Changing the payload or options returns a new builder. Every matrix option
has a method of the same name, which clears the option when called without an argument. Each builder
generates its matrix on first use and reuses it for every output, so rendering SVG and PNG from one
builder encodes once.

The matrix is a flat row-major array of modules plus an equally sized array of module roles. All
matrices of one version share their roles array.

The matrix is readonly in its types and is not frozen at runtime. Freezing costs up to 3% of the
time to generate a code and only guards against callers who bypass the types. The values that
factories return, such as center images and the Kanji table, stay frozen: Svelte, Solid, and Vue
would otherwise wrap them in proxies and Core would no longer recognize them.

## Validation

Trust the types. Add a runtime check only for something TypeScript cannot express, or for input of
the builder and the payload helpers, where a wrong value can silently give a wrong or invalid QR code:

| Check at runtime                                                                                 | Leave to the types                                             |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| The payload type, matrix options, and options of `microQR()`, `rMQR()`, and `structuredAppend()` | Unions, booleans, functions, and object shapes everywhere else |
| The fields of payload helpers                                                                    | Missing required options everywhere else                       |
| Ranges of a `number`, such as `moduleSize` or a shape radius                                     | Unknown option names                                           |
| The format of a string, such as a color or data URL                                              |                                                                |
| Whether the payload is well-formed text and fits the mode and symbol                             |                                                                |
| Combinations that chained builder calls can create                                               |                                                                |
| Results from application code, such as a custom segmenter                                        |                                                                |
| Whether a center image or Kanji table came from this copy of the package                         |                                                                |

The first two rows are the only checks that repeat the types. Add another one there only if a wrong
value would otherwise go unnoticed. See
[ADR 0044](../docs/adr/0044-trust-types-over-runtime-checks.md).

Applications validate other untyped input, such as form values for a style, before they pass it in.
The CLI validates its own flags, except the rMQR version, which it leaves to `rMQR()`.

A bad value that slips past the types may give a wrong result, but it must never hang.

## Generated output

The same payload and options always give the same output within one version. Between versions it can
change. See [Generated artifacts](./independent-releases.md#generated-artifacts).
