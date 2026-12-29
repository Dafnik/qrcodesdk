<!-- Generated from apps/docs/src/content/docs/packages/solid.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/solid

[![Open @qrcodesdk/solid on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/solid?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/solid) ![@qrcodesdk/solid version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/solid?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/solid install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/solid?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/solid download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/solid?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/solid source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/solid?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/solid)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground/?package=solid)**

SolidJS components that render QR codes as inline SVG, as PNG, WebP, GIF, or JPEG Image elements, or
as Canvas elements.

## Install

```sh
npm install @qrcodesdk/solid
```

```sh
pnpm add @qrcodesdk/solid
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/solid
```

**bun**

```sh
bun add @qrcodesdk/solid
```

**yarn**

```sh
yarn add @qrcodesdk/solid
```

</details>

## Quick start

Import a component in a SolidJS app.

```tsx
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/solid';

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

| SolidJS | Vite plugin            | JSX import source |
| ------- | ---------------------- | ----------------- |
| 1.9     | `vite-plugin-solid`    | `solid-js`        |
| 2.x     | `@solidjs/vite-plugin` | `@solidjs/web`    |

Solid 2 apps also need `@solidjs/web` installed.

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

| Prop                                       | Type                                     | Description                                                                                 |
| ------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `payload`                                  | `string \| number`                       | Required QR code payload.                                                                   |
| `options`                                  | Component-specific options               | Optional `matrix` options and renderer options, such as `QRCodeSVGOptions` for `QRCodeSVG`. |
| `class`, `style`, other `<div>` attributes | `JSX.IntrinsicElements['div']`           | Applied to the wrapper `<div>` that contains the output element.                            |
| `ref`                                      | `(handle: QRCodeDownloadHandle) => void` | Receives a download handle for SVG and image components after mounting.                     |

Use `QRCodeSVG` unless you need an image file. See
[Choose a file format](https://qrcodesdk.dev/guides/download-or-save/#choose-a-file-format) for the differences.

## Live examples

### SVG

```tsx
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/solid';

const options: QRCodeSVGOptions = {
  accessibility: {
    title: 'QR code for qrcodesdk.dev',
    ariaLabel: 'Scan to open qrcodesdk.dev',
  },
};

export default function QRCodeSVGExample() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

### PNG

```tsx
import {QRCodePNG, type QRCodePNGImageOptions} from '@qrcodesdk/solid';

const options: QRCodePNGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodePNGExample() {
  return <QRCodePNG payload="https://qrcodesdk.dev" options={options} />;
}
```

### WebP

```tsx
import {QRCodeWebP, type QRCodeWebPImageOptions} from '@qrcodesdk/solid';

const options: QRCodeWebPImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeWebPExample() {
  return <QRCodeWebP payload="https://qrcodesdk.dev" options={options} />;
}
```

### GIF

```tsx
import {QRCodeGIF, type QRCodeGIFImageOptions} from '@qrcodesdk/solid';

const options: QRCodeGIFImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeGIFExample() {
  return <QRCodeGIF payload="https://qrcodesdk.dev" options={options} />;
}
```

### JPEG

```tsx
import {QRCodeJPEG, type QRCodeJPEGImageOptions} from '@qrcodesdk/solid';

const options: QRCodeJPEGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  quality: 90,
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};

export default function QRCodeJPEGExample() {
  return <QRCodeJPEG payload="https://qrcodesdk.dev" options={options} />;
}
```

### Canvas

```tsx
import {QRCodeCanvas, type QRCodeCanvasOptions} from '@qrcodesdk/solid';

const options: QRCodeCanvasOptions = {
  style: {
    moduleSize: 8,
    quietZone: 4,
    foreground: '#111827',
    background: '#ffffff',
  },
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};

export default function QRCodeCanvasExample() {
  return <QRCodeCanvas payload="https://qrcodesdk.dev" options={options} />;
}
```

### PNG download

```tsx
import {QRCodePNG, type QRCodeDownloadHandle, type QRCodePNGImageOptions} from '@qrcodesdk/solid';

const options: QRCodePNGImageOptions = {
  accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
};

export default function QRCodeDownloadPNGExample() {
  let qrcode: QRCodeDownloadHandle | undefined;

  return (
    <>
      <QRCodePNG
        payload="https://qrcodesdk.dev"
        options={options}
        ref={(handle) => (qrcode = handle)}
      />
      <button onClick={() => qrcode?.download('qrcodesdk')} type="button">
        Download PNG
      </button>
    </>
  );
}
```

## Center images

Load the image, and store it in a signal. Pass `canvasCenterImage(image)` as `options.centerImage`.
`QRCodeSVG` takes `svgCenterImage()` with a data URL instead. See the [complete
example](https://qrcodesdk.dev/guides/center-images/#solid).

## Download files

Every component except `QRCodeCanvas` passes a handle with `download(filename?)` to its `ref`. See the
[example](https://qrcodesdk.dev/guides/download-or-save/#download-from-solid).

## Server-side rendering

`QRCodeSVG` renders on the server. The image and Canvas components need the DOM, so they render an empty
wrapper on the server and fill it in the browser.

## Options

`matrix` holds the [encoding options](https://qrcodesdk.dev/reference/builder/#matrix-options). The options for the
output, such as [`style`](https://qrcodesdk.dev/guides/customize/), sit next to it:

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/solid';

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

`@qrcodesdk/solid` also exports the [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as
`wifiPayload()`, and `qrcode()`, to [validate
payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering).

### Keep options stable

Components compare plain objects by value, so you can write options inline. Create center images,
shapes, symbols, and other values from a function once or in a memo. Otherwise, the QR code renders
again every time.

## Errors

Components throw [`QRCodeError`](https://qrcodesdk.dev/reference/errors/) for invalid payloads and options. Catch them with
`ErrorBoundary` in Solid 1.9 or `Errored` in Solid 2. For server-side rendering,
[validate payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering) from users first.

Wrap calls to `download()` in your own `try`/`catch`.

## Documentation

- [@qrcodesdk/solid](https://qrcodesdk.dev/packages/solid/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
