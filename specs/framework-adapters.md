# Framework adapters

An adapter makes QRCodeSDK feel native in one framework. It connects framework state to Core and the
platform renderers and contains no encoding or drawing logic of its own.

## Component API

Every adapter has the same shape. See [ADR 0049](../docs/adr/0049-use-one-component-per-format.md).

- One component per output format, such as `QRCodeSVG` and `QRCodePNG`, so an application loads only
  the encoder it uses and gets only the options that apply.
- Two QR props: `payload` and `options`. Matrix options go in `options.matrix`.
- One exported options type per component, such as `QRCodeSVGOptions`: the options of its renderer
  plus `matrix`. Each adapter defines these types itself. Core and Browser do not export them,
  because their renderers do not read `matrix`. The web adapters use the same names and fields.
- A wrapper element that the framework owns. Other attributes, such as classes, apply to it.
- A handle to save the output: `download()` on the web, except for Canvas, and `toDataURL()` for
  React Native images.
- Re-exports of the factories and payload helpers that applications pass in, and of `qrcode()` and
  `QRCodeError` to validate payloads and handle errors, so the adapter is the only package they
  install.

## Updates

Components compare `options` by value. An object literal written inline does not encode again on every
render, and changing reactive state in place, as is normal in Svelte and Vue, updates the QR code.
Functions and factory values compare by identity. See
[ADR 0050](../docs/adr/0050-compare-component-options-by-value.md).

Matrix options and renderer options are tracked separately, so a color change does not encode again.

## Failed updates

**An old QR code must never stay on screen after an update fails.** Someone could scan the wrong
destination. Remove the old code first, then report the error the way the framework expects, such as
an error boundary. See [ADR 0051](../docs/adr/0051-never-show-a-stale-qr-code.md).

Test both a failure on the first render and a failure on an update, for payload, matrix, and renderer
options.

## Server rendering

Web adapters put the complete SVG in the first server response. Canvas and Image components render
after mounting because they need browser APIs. See
[Framework installation](./framework-installation.md#server-rendering).

## Supported versions

Each adapter follows its framework's own support policy instead of one shared rule. The
[release policy](../apps/docs/src/content/docs/project/release-policy.md) lists the versions. Tests
cover the minimum and the latest version of each range.

## Adding a framework

Add one when there is real demand, a stable major version, and someone to maintain it. It launches
with:

- every output format the platform supports
- server-rendered SVG, where the framework renders on a server
- installed-package fixtures for the minimum and latest supported version
- a docs page, examples, and a playground preview
- a release workflow and size scenarios

Adapters may gain a new feature at different times, but all of them should end up with it where the
framework allows.
