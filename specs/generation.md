# Generation contract

## Product scope

QRCodeSDK gives JavaScript applications a unified TypeScript API for preparing payloads, generating
QR code matrices, and rendering them for the target runtime. Its primary use is encoding text or a
non-negative safe integer into a single symbol. Standard QR is the default. Micro QR and rMQR are
opt-in.

Add [payload helpers](../CONTEXT.md#language) for open formats with a stable specification or a
documented stable convention that major scanners implement. A helper serializes fields into text.
Applications can pass their own text directly to the builder. Raw binary segments, structured
append, and GS1 require separate scope decisions.

Decoding caller-prepared image data is a possible future capability that needs its own spec.
Camera capture, scanning UI, and hosted services such as managed redirects and scan analytics are
outside the project scope.

## Shared API and package boundaries

- Agree on the meaning and behavior of a shared option before the first adapter publishes it.
  Follow framework conventions for how applications supply options. Adapters can ship equivalent
  capabilities on their own schedules.
- Keep published Core free of runtime dependencies. Core uses a runtime-neutral implementation
  for encoding and for SVG and text output. Browser, Node, and framework packages handle their
  platform-specific APIs.
- Keep optional features out of bundles that leave them unused. In particular, verify that a
  standard QR with SVG production bundle excludes Micro QR, rMQR, and the Kanji table. Convenience
  exports are fine when the existing [bundle inclusion checks](../packages/perf/README.md) confirm
  the same isolation.

## Validation

Use TypeScript to express allowed payload types, matrix options, and which builder operations
are available. An application can create a builder and supply its payload later. A typed call to
`matrix()` or `render()` requires a payload. Both the empty string and `0` are valid payloads.
Applications narrow or validate untyped inputs before passing them to Core.

Use runtime checks for constraints TypeScript cannot prove, such as whether a `number` is a
non-negative safe integer, whether the text fits the selected symbol, and whether independently
supplied options form a valid combination. Changing builder options creates a new builder. Each
builder generates its matrix lazily and reuses it for rendering. Report SDK validation failures
through `QRCodeError`.

## Rendering and scan reliability

- Preserve equivalent geometry, color, and layout for shared visual styling across graphical
  renderers. Pixel and byte differences can result from rasterization or format encoding. Keep
  options such as center-image sources, compression, and output accessibility with the renderers
  that own them. Terminal text has its own styling contract.
- Default library output to high-contrast square modules and a quiet zone of four modules for
  standard QR and two for Micro QR and rMQR. Allow valid custom settings, including settings that
  can reduce scan reliability. Applications test the final artifact with the scanners, dimensions,
  and display or print conditions they expect to use.
- Default the CLI to a module size of one and a quiet zone of two to keep terminal output compact.
  The same defaults apply when the CLI writes files. Users can choose other values with
  `--module-size` and `--quiet-zone`.

The [framework installation spec](./framework-installation.md#server-rendering) defines when web
components render. [Independent releases](./independent-releases.md#generated-artifacts) defines
compatibility for generated matrices, markup, and file bytes.
