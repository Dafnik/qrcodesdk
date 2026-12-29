<!-- Generated from apps/docs/src/content/docs/packages/react.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/react

[![Open @qrcodesdk/react on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/react?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/react) ![@qrcodesdk/react version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/react?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/react install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/react?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/react download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/react?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/react source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/react?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/react)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground/?package=react)**

React components that render QR codes as inline SVG, as PNG, WebP, GIF, or JPEG Image elements, or
as Canvas elements.

## Install

```sh
npm install @qrcodesdk/react
```

```sh
pnpm add @qrcodesdk/react
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/react
```

**bun**

```sh
bun add @qrcodesdk/react
```

**yarn**

```sh
yarn add @qrcodesdk/react
```

</details>

## Quick start

Import a component where you need it:

```tsx
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/react';

const options: QRCodeSVGOptions = {
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};

export function App() {
  return (
    <figure>
      <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />
      <figcaption>
        Scan the code or open <a href="https://qrcodesdk.dev">qrcodesdk.dev</a>
      </figcaption>
    </figure>
  );
}
```

`ariaLabel` names the QR code for screen readers. Without it, they skip the code, so leave it out
only when nearby content already explains it. The image components take `alt` instead.

## Version compatibility

| @qrcodesdk/react | React               |
| ---------------- | ------------------- |
| `0.x.x`          | `^18.0.0` `^19.0.0` |

## Components

Every component takes the same `payload` and `options` props. Your bundle only includes the formats you
import.

| Component      | Output               | Download support |
| -------------- | -------------------- | ---------------- |
| `QRCodeSVG`    | `Inline SVG element` | SVG              |
| `QRCodePNG`    | `PNG-backed <img>`   | PNG              |
| `QRCodeWebP`   | `WebP-backed <img>`  | WebP             |
| `QRCodeGIF`    | `GIF-backed <img>`   | GIF              |
| `QRCodeJPEG`   | `JPEG-backed <img>`  | JPEG             |
| `QRCodeCanvas` | `<canvas> element`   | None             |

### Component props

| Prop                                      | Type                              | Description                                                                                                                |
| ----------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `payload`                                 | `string \| number`                | Required QR code payload.                                                                                                  |
| `options`                                 | Component-specific options        | Optional `matrix` options and renderer options, such as `QRCodeSVGOptions` for `QRCodeSVG`.                                |
| `className`, `style`, other `<div>` props | `ComponentPropsWithoutRef<'div'>` | Passed to the wrapper `<div>` that contains the output element. `children` and `dangerouslySetInnerHTML` are not accepted. |
| `ref`                                     | `Ref<QRCodeDownloadHandle>`       | Receives `download(filename?)`, not the wrapper element. `QRCodeCanvas` does not accept a `ref`.                           |

Use `QRCodeSVG` unless you need an image file. See
[Choose a file format](https://qrcodesdk.dev/guides/download-or-save/#choose-a-file-format) for the differences.

## Live examples

### SVG

```tsx
import {useMemo} from 'react';

import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/react';

export default function QRCodeSVGExample() {
  const options = useMemo<QRCodeSVGOptions>(
    () => ({
      accessibility: {
        title: 'QR code for qrcodesdk.dev',
        ariaLabel: 'Scan to open qrcodesdk.dev',
      },
    }),
    [],
  );

  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

### PNG

```tsx
import {useMemo} from 'react';

import {QRCodePNG, type QRCodePNGImageOptions} from '@qrcodesdk/react';

export default function QRCodePNGExample() {
  const options = useMemo<QRCodePNGImageOptions>(
    () => ({
      style: {moduleSize: 8, quietZone: 4},
      accessibility: {
        alt: 'QR code: scan to open qrcodesdk.dev',
      },
    }),
    [],
  );

  return <QRCodePNG payload="https://qrcodesdk.dev" options={options} />;
}
```

### WebP

```tsx
import {useMemo} from 'react';

import {QRCodeWebP, type QRCodeWebPImageOptions} from '@qrcodesdk/react';

export default function QRCodeWebPExample() {
  const options = useMemo<QRCodeWebPImageOptions>(
    () => ({
      style: {moduleSize: 8, quietZone: 4},
      accessibility: {
        alt: 'QR code: scan to open qrcodesdk.dev',
      },
    }),
    [],
  );

  return <QRCodeWebP payload="https://qrcodesdk.dev" options={options} />;
}
```

### GIF

```tsx
import {useMemo} from 'react';

import {QRCodeGIF, type QRCodeGIFImageOptions} from '@qrcodesdk/react';

export default function QRCodeGIFExample() {
  const options = useMemo<QRCodeGIFImageOptions>(
    () => ({
      style: {moduleSize: 8, quietZone: 4},
      accessibility: {
        alt: 'QR code: scan to open qrcodesdk.dev',
      },
    }),
    [],
  );

  return <QRCodeGIF payload="https://qrcodesdk.dev" options={options} />;
}
```

### JPEG

```tsx
import {useMemo} from 'react';

import {QRCodeJPEG, type QRCodeJPEGImageOptions} from '@qrcodesdk/react';

export default function QRCodeJPEGExample() {
  const options = useMemo<QRCodeJPEGImageOptions>(
    () => ({
      style: {moduleSize: 8, quietZone: 4},
      quality: 90,
      accessibility: {
        alt: 'QR code: scan to open qrcodesdk.dev',
      },
    }),
    [],
  );

  return <QRCodeJPEG payload="https://qrcodesdk.dev" options={options} />;
}
```

### Canvas

```tsx
import {useMemo} from 'react';

import {QRCodeCanvas, type QRCodeCanvasOptions} from '@qrcodesdk/react';

export default function QRCodeCanvasExample() {
  const options = useMemo<QRCodeCanvasOptions>(
    () => ({
      style: {
        moduleSize: 8,
        quietZone: 4,
        foreground: '#111827',
        background: '#ffffff',
      },
      accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
    }),
    [],
  );

  return <QRCodeCanvas payload="https://qrcodesdk.dev" options={options} />;
}
```

### PNG download

```tsx
import {useMemo, useRef} from 'react';

import {QRCodePNG, type QRCodeDownloadHandle, type QRCodePNGImageOptions} from '@qrcodesdk/react';

export default function QRCodeDownloadPNGExample() {
  const qrcode = useRef<QRCodeDownloadHandle>(null);
  const options = useMemo<QRCodePNGImageOptions>(
    () => ({accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'}}),
    [],
  );

  return (
    <>
      <QRCodePNG payload="https://qrcodesdk.dev" options={options} ref={qrcode} />
      <button onClick={() => qrcode.current?.download('qrcodesdk')} type="button">
        Download PNG
      </button>
    </>
  );
}
```

## Center images

Load the image, and store the options with `canvasCenterImage(image)` in state. `QRCodeSVG` takes
`svgCenterImage()` with a data URL instead. See the [complete example](https://qrcodesdk.dev/guides/center-images/#react).

## Download files

Every component except `QRCodeCanvas` has a `download(filename?)` method on its `ref`. See the
[example](https://qrcodesdk.dev/guides/download-or-save/#download-from-react).

## Server-side rendering

`QRCodeSVG` renders on the server. The image and Canvas components need the DOM, so they render an empty
wrapper on the server and fill it in the browser.

### Next.js

You can use the components directly in a Server Component. Import shapes from
`@qrcodesdk/react/style` and payload helpers from `@qrcodesdk/react/payload`, because functions from
`@qrcodesdk/react` cannot be called there:

```tsx
import {QRCodeSVG} from '@qrcodesdk/react';
import {wifiPayload} from '@qrcodesdk/react/payload';
import {rounded} from '@qrcodesdk/react/style';

export default function Page() {
  return (
    <QRCodeSVG
      payload={wifiPayload({ssid: 'Office Wi-Fi', password: 'correct horse battery staple'})}
      options={{
        style: {modules: rounded()},
        accessibility: {ariaLabel: 'Scan to join Office Wi-Fi'},
      }}
    />
  );
}
```

Create other values in a client component: `finder()` and `alignment()` styles, center images,
symbols such as `microQR()`, `automaticSegmenter`, and `kanji`.

```tsx
'use client';

import {QRCodeSVG, type QRCodeSVGOptions, circle, finder} from '@qrcodesdk/react';

const options: QRCodeSVGOptions = {style: {finder: finder({center: circle()})}};

export function StyledQRCode() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

## Options

`matrix` holds the [encoding options](https://qrcodesdk.dev/reference/builder/#matrix-options). The options for the
output, such as [`style`](https://qrcodesdk.dev/guides/customize/), sit next to it:

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/react';

const options: QRCodeSVGOptions = {
  matrix: {errorCorrectionLevel: 'H'},
  style: {moduleSize: 8, modules: rounded(), finder: finder({center: circle()})},
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};
```

Each component has its own options type:

| Component      | Options type             | Extra options                   |
| -------------- | ------------------------ | ------------------------------- |
| `QRCodeSVG`    | `QRCodeSVGOptions`       | None                            |
| `QRCodePNG`    | `QRCodePNGImageOptions`  | None                            |
| `QRCodeWebP`   | `QRCodeWebPImageOptions` | None                            |
| `QRCodeGIF`    | `QRCodeGIFImageOptions`  | `transparency.threshold`        |
| `QRCodeJPEG`   | `QRCodeJPEGImageOptions` | `quality`, `transparency.matte` |
| `QRCodeCanvas` | `QRCodeCanvasOptions`    | None                            |

`@qrcodesdk/react` also exports the [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as
`wifiPayload()`, and `qrcode()`, to [validate
payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering).

### Keep options stable

Components compare plain objects by value, so you can write options inline. Create center images,
shapes, symbols, and other values from a function outside the component or with `useMemo`.
Otherwise, the QR code renders again every time.

Pass a new object to change an option, instead of changing a property of the same object.

## Errors

Components throw [`QRCodeError`](https://qrcodesdk.dev/reference/errors/) for invalid payloads and options. Place an
error boundary above the component to catch them. Error boundaries do not work during server-side
rendering, so [validate payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering) from users first.

Wrap calls to `download()` in your own `try`/`catch`.

## Documentation

- [@qrcodesdk/react](https://qrcodesdk.dev/packages/react/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
