# Architecture

## Packages

| Package                                                 | Adds                                                    | Depends on    |
| ------------------------------------------------------- | ------------------------------------------------------- | ------------- |
| `@qrcodesdk/core`                                       | Encoding, styling, payload helpers, SVG and text output | Nothing       |
| `@qrcodesdk/browser`                                    | Canvas, Image elements, and downloads                   | Core (peer)   |
| `@qrcodesdk/node`                                       | PNG, WebP, GIF, and JPEG buffers                        | Core (peer)   |
| `@qrcodesdk/cli`                                        | The `qrc` command                                       | Core, Node    |
| `@qrcodesdk/angular`, `react`, `solid`, `svelte`, `vue` | Web components                                          | Core, Browser |
| `@qrcodesdk/react-native`                               | Native SVG and image components                         | Core          |

Private packages: `@repo/component-options` holds the
[option handling](./shared-component-options.md) that every framework adapter ships in its own
artifact. `@repo/core-testing` holds shared fixtures, decoders, and the package verifier.
`@repo/perf` measures size and speed. `apps/docs` is the website and `apps/native-example` runs on
simulators.

Dependencies point toward Core. Core never knows about a DOM, Node.js, or a framework.

## How a QR code is made

1. A payload, optionally from a payload helper, goes into an immutable builder.
2. The builder resolves the matrix options and generates one QR code matrix, once.
3. A renderer turns the matrix into output. Graphical renderers share one styled drawing: color
   layers of rectangles and shape paths.
4. SVG, Canvas, and React Native SVG paint those layers directly. Raster output outside the browser
   fills pixels from them and passes the pixels to an encoder.

Fix a problem at the step that causes it. A drawing bug that shows in PNG and SVG belongs in the
styled drawing, not in both renderers.

## Runtime dependencies

Published packages have no third-party runtime dependencies. Framework runtimes are peers. The one
exception is `tslib` in the Angular package, which Angular libraries require. See
[ADR 0040](../docs/adr/0040-write-our-own-encoders.md).

All packages are [ESM only](../docs/adr/0041-publish-esm-only.md). Core targets ES2020 and needs only
a global `TextEncoder`, plus `URL` for the payload helpers with URL fields.

Core also runs in Hermes, which differs from Node.js. For example, a typed array built from a `Set`
is empty there. Leave a comment where code avoids such a difference, so nobody simplifies it back.

## Opt-in features

Anything that a standard QR code as SVG does not need gets its own entry point and is passed in as a
value: `microQR()`, `rMQR()`, `structuredAppend()`, `kanji`, `automaticSegmenter`, and the shape
factories. An application that does not import a feature must not bundle any of it. This holds even
when the feature would improve the default output. See [ADR 0042](../docs/adr/0042-pass-optional-features-as-imported-values.md).

The size report fails when an optional feature appears in a bundle that did not ask for it.

## Internal exports

Core exposes internals only as far as separately versioned packages need them. They live under
`@qrcodesdk/core/internal` and its subpaths, and their names start with `ɵ`.

- Do not add an internal export when the code can live in the package that uses it.
- Do not document internal exports or show them in public type declarations. A type that another
  package's public types need gets a supported name in Core's main entry. The
  [artifact verifier](../packages/core-testing/scripts/verify-package-artifact.mjs) checks that the
  declarations of the other packages do not refer to internal entries.
- Custom renderers receive the matrix and its module roles, not the styled drawing. See
  [ADR 0043](../docs/adr/0043-keep-the-styled-drawing-internal.md).

## Errors

Expected failures throw `QRCodeError` with one of six codes: `INVALID_PAYLOAD`, `PAYLOAD_TOO_LARGE`,
`INVALID_OPTIONS`, `RENDERER_MISSING`, `INVALID_IMAGE_SOURCE`, and `RENDER_FAILED`.

- Codes are broad on purpose, so applications can handle them. The field and reason go in `details`.
- Do not add a code for a new validation rule.
- Never put a secret in an error. Wi-Fi passwords are redacted.
- Libraries never write to the console. Warnings there are easy to miss and pollute the
  application's output. Risky but valid options are explained in the docs.
