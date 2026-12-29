---
title: Errors
description: Reference for QRCodeError codes, when each one is thrown, its details and cause, and how to handle it in plain code and framework components.
docType: reference

related:
  - ../guides/troubleshooting.md
  - ./builder.mdx
  - ./payloads.md
  - ../guides/center-images.md
  - ../guides/server-output.md
---

QRCodeSDK reports invalid input and failed output with `QRCodeError`.

Branch on its `code`, never on its `message`. Messages are written for people and can change in any
release.

## QRCodeError

`QRCodeError` extends `Error`. Import it from `@qrcodesdk/core` or `@qrcodesdk/core/error`, or
from your [framework package](#check-errors-from-framework-packages):

```ts
import {QRCodeError, type QRCodeErrorCode, QR_CODE_ERROR_CODES} from '@qrcodesdk/core';
```

| Property  | Type                                | Meaning                                                      |
| --------- | ----------------------------------- | ------------------------------------------------------------ |
| `name`    | `string`                            | Set to `'QRCodeError'` at runtime                            |
| `code`    | `QRCodeErrorCode`                   | One of the six codes below                                   |
| `message` | `string`                            | Human-readable description; do not parse it                  |
| `details` | `Readonly<Record<string, unknown>>` | Values that explain the failure; `{}` when there are none    |
| `cause`   | `unknown`                           | The underlying error, when one exists; otherwise `undefined` |

- `QR_CODE_ERROR_CODES` lists every code as a readonly array.
- `name` is typed as `string`, as inherited from `Error`, so it does not narrow the error type.
- `details` holds plain values for diagnostics. Each code below lists its keys. Treat any other key
  as informal.
- Some keys, such as `payload` and `value`, can hold user input. Check them before you write them to
  logs.

## Error codes

| Code                   | Thrown when                                                                                                | `details`                                                                           | `cause`                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------- |
| `INVALID_PAYLOAD`      | The payload cannot be encoded as configured, or a payload helper rejects a field                           | `payload` and optional `mode`; from payload helpers, `field`, `value`, and `reason` | `undefined`               |
| `PAYLOAD_TOO_LARGE`    | No version from 1 to 40 (or M1 to M4) fits the payload, or the pinned version is too small                 | `version` for a pinned version; otherwise usually `{}`                              | `undefined`               |
| `INVALID_OPTIONS`      | A matrix, renderer, shape, pattern, or center-image option is invalid, or Kanji mode lacks the Kanji table | `field` and `value`                                                                 | `undefined`               |
| `RENDERER_MISSING`     | `.render()` runs without a stored or supplied renderer                                                     | `{}`                                                                                | `undefined`               |
| `INVALID_IMAGE_SOURCE` | A center-image source is not usable                                                                        | `source` for `svgCenterImage()`; otherwise `{}`                                     | PNG decoder error, if any |
| `RENDER_FAILED`        | The runtime cannot produce the output                                                                      | `{}`                                                                                | Browser error, if any     |

### INVALID_PAYLOAD

The payload cannot be encoded as configured.

**Thrown by:** `.matrix()` and `.render()` when they generate the matrix;
[`structuredAppend()`](/guides/structured-append/) and [payload helpers](/reference/payloads/) such
as `wifiPayload()` when you call them.

**Common causes:**

- The payload is neither a string nor a number, such as `undefined` or an object.
- A numeric payload is negative, fractional, or not a safe integer.
- The text contains an unpaired UTF-16 surrogate, such as half of an emoji that was cut off.
- A concrete `mode` does not accept the payload, such as `mode: 'numeric'` with letters.
- A custom segmenter returns invalid segments. See the table below.
- A `structuredAppend()` symbol gets another payload than its own part.
- A payload helper rejects one of its fields. Helper errors include `details.field`, `details.value`,
  and `details.reason`. Nested fields use paths such as `addresses[0].postalCode`.

**Details:** `details.payload` holds the rejected payload or segment text. `details.mode` is set only
when a mode was involved:

| Failure                                                                                                       | `details`                                       |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| A payload that is neither a string nor a number                                                               | `payload`                                       |
| Negative, fractional, or unsafe numeric payload                                                               | `payload`                                       |
| Text with an unpaired UTF-16 surrogate                                                                        | `payload`                                       |
| A concrete `mode` does not accept the payload                                                                 | `payload` and the requested `mode`              |
| A segmenter returns no array or an empty array                                                                | `payload`, the original payload                 |
| A segment is empty (one segment may encode an empty payload), has an unknown mode, or splits a surrogate pair | `payload` with the segment text, and its `mode` |
| A segmenter returns both octet and Kanji segments with `eci: true`                                            | `payload` with the segment text, and its `mode` |
| A segment's text does not fit its mode                                                                        | `payload` with the segment text, and its `mode` |
| The segment texts do not join to the original payload                                                         | `payload`, the original payload                 |
| A `structuredAppend()` symbol gets another payload                                                            | `payload`                                       |

Read `details.mode` as optional. A segment with a missing or unknown mode reports that value, which
can be `undefined`.

Payload helpers set `field`, `value`, and `reason` instead. A rejected Wi-Fi `password` is replaced
with `'[REDACTED]'`.

**Fix:** Omit `mode` to let `auto` choose, or pick a mode that accepts the whole payload. Check
payloads from untyped sources before you pass them in, as shown below.

#### Payloads from untyped sources

`QRCodePayload` is `string | number`. TypeScript rejects other types, and the builder rejects them at
runtime when it generates the matrix. `undefined`, `null`, booleans, objects, and arrays all throw,
and so does `qrcode().matrix()` without a payload.

Typical sources are a value that has not loaded yet, a missing JSON field, or a framework binding
that receives `undefined`. Check such payloads first to show a placeholder instead of an error:

```ts
export function isQRCodePayload(value: unknown): value is string | number {
  return (
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
  );
}
```

- Do not use a truthiness test such as `if (payload)` instead. It drops `0` and the empty string,
  which are both valid payloads.
- Decide separately whether your application allows an empty payload.
- For data that loads asynchronously, render the QR code only after the value arrives and passes the
  check. See [The payload is missing](/guides/troubleshooting/#the-payload-is-missing) for framework
  examples.

### PAYLOAD_TOO_LARGE

The encoded payload does not fit any version at the chosen error correction level, or does not fit
the pinned `version`.

**Thrown by:** `.matrix()` and `.render()` when they generate the matrix, and `structuredAppend()` when
you call it.

Text longer than 7,089 characters, the most that any QR code holds, is rejected before it is
segmented or encoded. `structuredAppend()` accepts more, because it splits the text.

**Details:** `details.version` when a version is pinned; otherwise usually `{}`.

**Fix:** Any of these can make the payload fit:

- Remove the `version` pin.
- Lower the error correction level.
- Enable mixed-mode segmentation.
- Shorten the payload.
- [Split the payload across several codes](/guides/structured-append/).

See [Version and mask](/reference/builder/#version-and-mask).

### INVALID_OPTIONS

An option has a value that is not accepted.

**Thrown by:** renderer, shape, pattern, center-image, `microQR()`, `rMQR()`, and
`structuredAppend()` factories when you call them. `.matrix()` and `.render()` throw it for matrix
options when they generate the matrix, and `.render()` for `dimensions`.

The builder checks matrix options at runtime, so invalid values from JavaScript, JSON, or a type
assertion throw too. `undefined` leaves an option unset, and so does `null` for
`errorCorrectionLevel`. Unknown option names are ignored.

**Details:** `details.field` names the option and `details.value` holds the rejected value. Built-in
factories and renderers report these fields:

| `details.field`                                                                | Thrown by                                                                    | Accepted values                                                                                        |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `style.moduleSize`                                                             | Every built-in renderer factory                                              | A positive safe integer                                                                                |
| `style.quietZone`                                                              | Every built-in renderer factory                                              | A non-negative safe integer                                                                            |
| `style.foreground`, `style.background`                                         | SVG, Canvas, Image element, and Node.js raster renderer factories            | `#RRGGBB` or `#RRGGBBAA`                                                                               |
| `ansi.foreground`, `ansi.background`                                           | `QRCodeTextRenderer()`                                                       | `#RRGGBB` or `#RRGGBBAA`                                                                               |
| `accessibility.ariaLabel`, `accessibility.title`                               | `QRCodeSVGRenderer()`                                                        | Characters that XML allows; no control characters other than tab, line feed, and carriage return       |
| `quality`                                                                      | `QRCodeJPEGRenderer()`, `QRCodeJPEGImageRenderer()`                          | An integer from 1 to 100                                                                               |
| `transparency.matte`                                                           | `QRCodeJPEGRenderer()`, `QRCodeJPEGImageRenderer()`                          | An opaque `#RRGGBB` or `#RRGGBBFF` color                                                               |
| `transparency.threshold`                                                       | `QRCodeGIFRenderer()`, `QRCodeGIFImageRenderer()`                            | An integer from 0 to 256                                                                               |
| `compression.level`                                                            | `QRCodePNGRenderer()` from `@qrcodesdk/node`                                 | An integer from 0 to 9                                                                                 |
| `centerImage`                                                                  | SVG, Canvas, Image element, and Node.js raster renderer factories            | The value returned by the center-image factory of the same package copy                                |
| `centerImage.size`                                                             | `svgCenterImage()`, `canvasCenterImage()`, `rasterCenterImage()`             | A finite number greater than 0 and at most 1                                                           |
| `centerImage.padding`                                                          | `svgCenterImage()`, `canvasCenterImage()`, `rasterCenterImage()`             | A finite number of at least 0                                                                          |
| `centerImage.aspectRatio`                                                      | `svgCenterImage()`                                                           | A positive finite number                                                                               |
| `circle.size`                                                                  | `circle()`                                                                   | A number from 0.001 to 1                                                                               |
| `rounded.radius`                                                               | `rounded()`                                                                  | A number from 0 to 1                                                                                   |
| `diagonal.radius`                                                              | `diagonal()`                                                                 | A number from 0 to 1                                                                                   |
| `customShape.<piece>`, such as `customShape.module`                            | `customShape()`                                                              | Closed relative path data with `m`, `l`, `h`, `v`, `c`, `a`, and `z` that stays within the piece's box |
| `finder.color`, `alignment.color`                                              | `finder()`, `alignment()`                                                    | `#RRGGBB` or `#RRGGBBAA`                                                                               |
| `mode`                                                                         | `.matrix()` or `.render()`                                                   | `'auto'`, `'numeric'`, `'alphanumeric'`, `'octet'`, or `'kanji'`                                       |
| `eci`                                                                          | `.matrix()` or `.render()`                                                   | A boolean                                                                                              |
| `errorCorrectionLevel`                                                         | `.matrix()` or `.render()`                                                   | `'L'`, `'M'`, `'Q'`, or `'H'`                                                                          |
| `version`                                                                      | `.matrix()` or `.render()`                                                   | An integer from 1 to 40                                                                                |
| `mask`                                                                         | `.matrix()` or `.render()`                                                   | An integer from 0 to 7                                                                                 |
| `symbol`                                                                       | `.matrix()` or `.render()`                                                   | A symbol from `microQR()`, `rMQR()`, or `structuredAppend()`                                           |
| `segmenter`                                                                    | `.matrix()` or `.render()`                                                   | A function                                                                                             |
| `kanji`                                                                        | `.matrix()`, `.render()`, or `automaticSegmenter`                            | The `kanji` export of `@qrcodesdk/core/kanji`. Required by the `kanji` mode and Kanji segments         |
| `microQR.version`, `microQR.mask`, `microQR.fallback`                          | `microQR()`                                                                  | `'M1'` to `'M4'`, an integer from 0 to 3, and a boolean                                                |
| `version`, `mask`, `eci`, `segmenter`                                          | `.matrix()` or `.render()` with a `microQR()` symbol                         | Unset. `eci` can also be `false`                                                                       |
| `errorCorrectionLevel`                                                         | `.matrix()` or `.render()` with a `microQR()` symbol                         | `L` or `M`, or `Q` for M4. A pinned M1 accepts `L` or `M`. With `fallback: true`, any level            |
| `rMQR.version`                                                                 | `rMQR()`                                                                     | A version from `'R7x43'` to `'R17x139'`, or a height from `'R7'` to `'R17'`                            |
| `version`, `mask`, `eci`, `segmenter`                                          | `.matrix()` or `.render()` with an `rMQR()` symbol                           | Unset. `eci` can also be `false`                                                                       |
| `errorCorrectionLevel`                                                         | `.matrix()` or `.render()` with an `rMQR()` symbol                           | `M` or `H`                                                                                             |
| `symbol`                                                                       | `structuredAppend()`                                                         | Unset                                                                                                  |
| `structuredAppend.symbols`                                                     | `structuredAppend()`                                                         | An integer from 2 to 16 without `version`, or unset with `version`                                     |
| `version`, `mask`, `eci`, `segmenter`, `kanji`, `mode`, `errorCorrectionLevel` | `structuredAppend()`, or `.matrix()` and `.render()` with one of its symbols | In `structuredAppend()`, the values listed above. With a symbol, unset or the value of the sequence    |
| `dimensions`                                                                   | `.render()` with any built-in renderer                                       | See below                                                                                              |

`dimensions` is the output width or height: `moduleSize × (matrix width + 2 × quietZone)`, and the
same with the matrix height.

- Both must be positive safe integers.
- Node.js raster renderers also reject output above 67,108,864 pixels, such as 8,192 × 8,192,
  before allocating it. `details.value` then holds the width and the height.

**Fix:** Change the option named in `details.field` to a value from the table.

### RENDERER_MISSING

`.render()` ran without a renderer.

**Thrown by:** `.render()` when no renderer was passed and none was stored with `.renderer()`.

**Details:** `{}`.

**Common causes:** Builders from `qrcode()` track the stored renderer in their type, so TypeScript
normally rejects this call. The check is lost when:

- you annotate the builder with the broad `QRCodeBuilder` type, which accepts builders with or
  without a stored renderer;
- you call the builder from JavaScript.

**Fix:** Pass the renderer directly: `.render(renderer)`.

### INVALID_IMAGE_SOURCE

A center-image source cannot be used.

| Thrown by                                      | When                                                                                       | `details` / `cause`                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Core `svgCenterImage()`                        | The source is not an embedded `data:image/...` URL                                         | `details.source` holds the rejected value   |
| React Native `svgCenterImage()`                | The source has an invalid shape or uses an embedded SVG data URL                           | `details.source` holds the rejected value   |
| `rasterCenterImage()`                          | The bytes are not a valid PNG, exceed 16 MiB, or exceed 16,777,216 pixels (width × height) | `cause` holds the decoder error for bad PNG |
| Canvas and Image renderers, during `.render()` | The `canvasCenterImage()` source is not loaded yet or has no positive intrinsic size       | `{}`                                        |

**Fix:** Use a data URL for core SVG output and a supported raster image for React Native SVG
output. Pass valid PNG bytes to `rasterCenterImage()`. Wait for browser images to load before
rendering. See [Add a center image](/guides/center-images/).

### RENDER_FAILED

The runtime cannot produce the output.

**Thrown by:** browser renderers during `.render()`.

**Common causes:**

- The Canvas renderer cannot get a 2D context.
- An Image element renderer cannot encode a Canvas tainted by a cross-origin center image. `cause`
  holds the browser's error, usually a `SecurityError` `DOMException`.
- An Image element renderer fails for another reason. The message is
  `QR code image rendering failed`, and `cause` holds the browser's error.
- The output is too large for the browser encoder: wider or higher than 16,384 pixels for WebP, or
  65,535 pixels for GIF and JPEG Image elements.

Node.js renderers never reach these size limits. They reject output above 8,192 × 8,192 pixels with
`INVALID_OPTIONS` first.

## Factory failures and render failures

Builders are lazy. `qrcode(payload)` and its option methods never throw. Errors appear at these
points:

| When it throws                                           | Codes                                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| When you call a renderer, shape, or center-image factory | `INVALID_OPTIONS`, `INVALID_IMAGE_SOURCE` from `svgCenterImage()` or `rasterCenterImage()`    |
| When you call a payload helper                           | `INVALID_PAYLOAD`                                                                             |
| When `.matrix()` or `.render()` generates the matrix     | `INVALID_PAYLOAD`, `PAYLOAD_TOO_LARGE`, `INVALID_OPTIONS` for matrix options                  |
| When `.render()` runs the renderer                       | `RENDERER_MISSING`, `INVALID_OPTIONS` for dimensions, `INVALID_IMAGE_SOURCE`, `RENDER_FAILED` |

- Create renderers and center images once, at module level or when options change, so invalid
  options fail early.
- Call `.matrix()` or `.render()` in the code path that can report a payload problem to the user.

Errors that do not come from QRCodeSDK pass through unchanged. Examples: a custom segmenter or
renderer that throws, a browser renderer called where `document` does not exist, or a failed file
write.

## Handle errors by code

```ts
import {QRCodeError, QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const renderer = QRCodeSVGRenderer();

export function renderQRCode(payload: string): {svg: string} | {error: string} {
  try {
    return {svg: qrcode(payload).render(renderer)};
  } catch (error) {
    if (!(error instanceof QRCodeError)) throw error;

    switch (error.code) {
      case 'PAYLOAD_TOO_LARGE':
        return {error: 'This text is too long for a QR code.'};
      case 'INVALID_PAYLOAD':
        return {error: 'This text cannot be encoded with the selected mode.'};
      default:
        throw error;
    }
  }
}
```

## Check errors from framework packages

Import `QRCodeError` from the package that your components come from:

```ts
import {QRCodeError} from '@qrcodesdk/react';

export function getErrorCode(error: unknown) {
  return error instanceof QRCodeError ? error.code : undefined;
}
```

If you import it from a different copy of Core, `instanceof` fails.

### Where components throw

| Framework    | SVG component throws during    | Image and Canvas components throw during                                                                  | Catch it in the browser with                                                  |
| ------------ | ------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Angular      | An `effect()`                  | An `effect()`                                                                                             | Angular's `ErrorHandler`; there is no component boundary                      |
| React        | Rendering                      | Rendering for invalid renderer options; a `useEffect` after commit for payload problems                   | An error boundary above the component                                         |
| React Native | Rendering                      | Rendering                                                                                                 | An error boundary above the component                                         |
| Solid        | Rendering, in a `createMemo()` | Component setup, in a `createMemo()`, for invalid renderer options; a browser effect for payload problems | `ErrorBoundary` in Solid 1.9 or `Errored` in Solid 2                          |
| Svelte       | Rendering, in a `$derived`     | An `$effect`                                                                                              | `<svelte:boundary>` with a `failed` snippet or `onerror`, Svelte 5.3 or newer |
| Vue          | Rendering, in a `computed`     | A watcher after mounting                                                                                  | `onErrorCaptured()` in a parent or `app.config.errorHandler`                  |

- **React:** components create their renderer with `useMemo()`. Invalid renderer options, such as
  `style.moduleSize: 0`, throw during render. Payload problems throw later, in the effect that
  generates the image. Error boundaries catch both in the browser.
- **Solid:** components create their renderer in a `createMemo()`. Invalid renderer options, such as
  `style.moduleSize: 0`, throw when the component is set up. Payload problems throw later, in the
  browser effect that generates the image or canvas. `ErrorBoundary` or `Errored` catches both.
- **Svelte:** `<svelte:boundary>` needs Svelte 5.3.0 and a `failed` snippet or an `onerror`
  handler. Without one, Svelte rethrows the error. `@qrcodesdk/svelte` supports Svelte 5.0 and
  newer. On 5.0 to 5.2, [validate before rendering](#validate-before-rendering).
- **All frameworks:** these mechanisms catch only errors from the component's own rendering and
  effects. Wrap `download()` calls in event handlers and your own async code, such as loading a
  center image, in `try`/`catch`.

### Server-side rendering

The table above covers the browser. On the server, only SVG components generate a QR code. Image and
Canvas components render an empty wrapper and generate the code after mounting in the browser.

A server-rendered SVG component that throws behaves differently:

- React error boundaries do not catch errors during server-side rendering.
- `<svelte:boundary>` has no effect on the server by default, so the whole render fails.

Validate payloads before server-side rendering. If an error still reaches the server render, handle
it with your server framework's error page or error hook.

### Validate before rendering

For user-controlled payloads, validate before you render the component instead of relying on a
boundary. This works in the browser, on the server, and in every supported Svelte version.

Generate the matrix with the same matrix options the component receives:

```tsx
import {useMemo} from 'react';

import {
  QRCodeError,
  type QRCodeMatrixOptions,
  QRCodeSVG,
  type QRCodeSVGOptions,
  qrcode,
} from '@qrcodesdk/react';

const matrix: QRCodeMatrixOptions = {errorCorrectionLevel: 'Q'};
const options: QRCodeSVGOptions = {matrix, accessibility: {ariaLabel: 'Scan the entered text'}};

/** Returns a message for payloads that cannot become a QR code, or `undefined`. */
export function getPayloadError(payload: string): string | undefined {
  try {
    qrcode(payload).options(matrix).matrix();
    return undefined;
  } catch (error) {
    if (!(error instanceof QRCodeError)) throw error;

    switch (error.code) {
      case 'PAYLOAD_TOO_LARGE':
        return 'This text is too long for a QR code.';
      case 'INVALID_PAYLOAD':
        return 'This text cannot be encoded with the selected mode.';
      default:
        throw error;
    }
  }
}

export function UserQRCode({payload}: {payload: string}) {
  const payloadError = useMemo(() => getPayloadError(payload), [payload]);

  if (payloadError) return <p role="alert">{payloadError}</p>;
  return <QRCodeSVG payload={payload} options={options} />;
}
```

- In another framework, import from its package instead. Call `getPayloadError()` from an Angular `computed()`, a Solid
  `createMemo()`, a Svelte `$derived`, or a Vue `computed()`. Render the QR code only when it returns `undefined`.
- A Next.js Server Component cannot call `qrcode()` from `@qrcodesdk/react`. Validate in a client
  component, or [add Core](/getting-started/choose-your-setup/#add-core-to-a-framework-project).
- The component builds its matrix again, so the check costs one extra matrix generation.
- Renderer options such as `style` usually come from your own code, not from users. Cover them with
  tests instead.

For problems that do not throw, such as a QR code that does not scan, see
[Troubleshooting](/guides/troubleshooting/).
