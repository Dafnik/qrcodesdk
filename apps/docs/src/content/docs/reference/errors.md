---
title: Errors
description: Reference for QRCodeError codes, when each one is thrown, its details and cause, and how to handle it in plain code and framework components.
docType: reference

related:
  - ../guides/troubleshooting.md
  - ./builder.mdx
---

QRCodeSDK reports invalid input and failed output with `QRCodeError`. Check its `code`, not its
`message`, because messages can change in any release.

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

`QR_CODE_ERROR_CODES` lists every code.

:::caution[Check details before you log them]
`details` can contain user input, such as the payload. A password that a
payload helper rejects appears as `'[REDACTED]'`.
:::

## Error codes

| Code                   | Thrown when                                                        | `details`                                                                            |
| ---------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `INVALID_PAYLOAD`      | The payload cannot be encoded, or a payload helper rejects a field | `payload` and sometimes `mode`; from payload helpers, `field`, `value`, and `reason` |
| `PAYLOAD_TOO_LARGE`    | The payload does not fit any version, or the pinned version        | `version` when it is pinned                                                          |
| `INVALID_OPTIONS`      | An option has a value that is not accepted                         | `field` and `value`                                                                  |
| `RENDERER_MISSING`     | `.render()` has no renderer                                        | `{}`                                                                                 |
| `INVALID_IMAGE_SOURCE` | A center image cannot be used                                      | `source` from `svgCenterImage()`                                                     |
| `RENDER_FAILED`        | The browser cannot produce the image                               | `{}`; `cause` holds the browser's error                                              |

### INVALID_PAYLOAD

Common causes:

- The payload is neither a string nor a non-negative integer, such as `undefined`.
- The `mode` does not accept the payload, such as `'numeric'` with letters. Omit `mode` to select it
  automatically.
- The text was cut in the middle of an emoji.
- A custom segmenter returns [invalid segments](/reference/builder/#custom-segmenter).
- A [payload helper](/reference/payloads/) rejects a field. `details.field` names it, such as
  `addresses[0].postalCode`.

#### Payloads from untyped sources

A payload can be `undefined` at runtime while data is loading or when a JSON field is missing. Check it
first to show a placeholder instead of an error:

```ts
export function isQRCodePayload(value: unknown): value is string | number {
  return (
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
  );
}
```

Do not use `if (payload)`, because `0` and the empty string are valid payloads. See
[The payload is missing](/guides/troubleshooting/#the-payload-is-missing) for framework examples.

### PAYLOAD_TOO_LARGE

See [The payload does not fit](/guides/troubleshooting/#the-payload-does-not-fit) for ways to make
it fit.

### INVALID_OPTIONS

The message names the option and the values it accepts. `details.field` is the path of the option,
such as `style.moduleSize`. When it is `dimensions`, the output is too large. Reduce `moduleSize`.

### RENDERER_MISSING

Pass a renderer to `.render()`, or store one with `.renderer()`. TypeScript normally catches this,
but not when you annotate a variable with the general `QRCodeBuilder` type.

### INVALID_IMAGE_SOURCE

- `svgCenterImage()` needs an embedded `data:image/...` URL. In React Native, it needs a raster image.
- `rasterCenterImage()` needs the bytes of a PNG file within the
  [size limits](/reference/renderers/png/#constraints).
- `canvasCenterImage()` needs an image that is loaded before you render.

See [Add a center image](/guides/center-images/).

### RENDER_FAILED

Only browser renderers throw this. Common causes:

- A center image from another origin
  [tainted the canvas](/guides/troubleshooting/#the-canvas-is-tainted).
- The image is [too large for its format](/reference/renderers/image/#constraints).

## When errors are thrown

| When you call                                      | It can throw                                              |
| -------------------------------------------------- | --------------------------------------------------------- |
| `qrcode()` and its option methods                  | Nothing                                                   |
| A renderer, shape, symbol, or center image factory | `INVALID_OPTIONS`, `INVALID_IMAGE_SOURCE`                 |
| A payload helper                                   | `INVALID_PAYLOAD`                                         |
| `structuredAppend()`                               | `INVALID_OPTIONS`, `INVALID_PAYLOAD`, `PAYLOAD_TOO_LARGE` |
| `.matrix()`                                        | `INVALID_OPTIONS`, `INVALID_PAYLOAD`, `PAYLOAD_TOO_LARGE` |
| `.render()`                                        | Any code                                                  |

Create renderers once at module level, so that invalid options fail at startup.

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

With a `QRCodeError` from another copy of Core, `instanceof` fails.

### Catch errors from components

| Framework    | Catch errors with                                                      |
| ------------ | ---------------------------------------------------------------------- |
| Angular      | Angular's `ErrorHandler`                                               |
| React        | An error boundary above the component                                  |
| React Native | An error boundary above the component                                  |
| Solid        | `ErrorBoundary` in Solid 1.9 or `Errored` in Solid 2                   |
| Svelte       | [`<svelte:boundary>`](/packages/svelte/#errors), from Svelte 5.3       |
| Vue          | `onErrorCaptured()` in a parent component or `app.config.errorHandler` |

These do not catch errors from `download()` or your own event handlers. Wrap those calls in
`try`/`catch`. In React and Svelte, they also do not work during server-side rendering, so validate
the payload before you render.

### Validate before rendering

Validate payloads that users enter before you render the component. Generate the matrix with the
same matrix options that the component receives:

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

In another framework, call `getPayloadError()` in a `computed()` (Angular and Vue), `createMemo()`
(Solid), or `$derived` (Svelte). In Next.js, call it in a client component.
