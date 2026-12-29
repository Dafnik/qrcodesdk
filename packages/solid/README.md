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

- `ariaLabel` names the QR code for screen readers. The link gives everyone another way to reach the
  destination.
- Without `accessibility` options, the QR code is decorative and hidden from assistive technology.
  Leave it unlabeled only when nearby content, such as this link, already explains it.
- `QRCodePNG`, `QRCodeWebP`, `QRCodeGIF`, `QRCodeJPEG`, and `QRCodeCanvas` take the same `payload`
  and `options` props. Image components also accept `accessibility.alt`.

## Version compatibility

| SolidJS | Vite plugin            | JSX import source |
| ------- | ---------------------- | ----------------- |
| 1.9     | `vite-plugin-solid`    | `solid-js`        |
| 2.x     | `@solidjs/vite-plugin` | `@solidjs/web`    |

Both versions use the same `@qrcodesdk/solid` import. The package ships JSX for the app's Solid
compiler to build. Solid 2 apps also need `@solidjs/web` installed.

## Components

Each output format has its own component. Your bundle only includes the encoders of the components
you import.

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

## Choose an image format

- `QRCodePNG` uses the browser's native PNG encoder.
- `QRCodeWebP` uses a lossless encoder bundled in the SDK. It also works in Safari and usually
  produces the smallest file.
- `QRCodeGIF` is limited to 256 colors and on-or-off transparency. Prefer PNG or WebP for
  transparent backgrounds and photographic center images.
- `QRCodeJPEG` is lossy and has no transparency. It blends transparent pixels onto a white matte by
  default. Its `quality` option ranges from 1 to 100 and defaults to 92. Use it only when a
  destination requires JPEG.

See [Image element renderers](https://qrcodesdk.dev/reference/renderers/image/) for details.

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

Load and decode a browser image, store it in a signal, and pass `canvasCenterImage(image)` as
`options.centerImage` for Canvas and image components. Pass `svgCenterImage(dataUrl)` to
`QRCodeSVG` for an embedded image. See [Add a center image](https://qrcodesdk.dev/guides/center-images/#solid) for a complete example.

## Download files

Pass a variable or callback to `ref` to receive the handle for an SVG or image component. It
arrives when the component renders in the browser, before `onMount` (Solid 1.9) or `onSettled`
(Solid 2) runs in a parent.
Call `download(filename?)` to save the current QR code. The method appends the file extension
when needed. See [Download from Solid](https://qrcodesdk.dev/guides/download-or-save/#download-from-solid) for an example.
For Canvas, see
[Export a canvas manually](https://qrcodesdk.dev/guides/download-or-save/#export-a-canvas-manually).

## Server-side rendering

- `QRCodeSVG` produces runtime-neutral SVG and renders on the server.
- `QRCodePNG`, `QRCodeWebP`, `QRCodeGIF`, `QRCodeJPEG`, and `QRCodeCanvas` need browser DOM and
  Canvas APIs. On the server, they render an empty wrapper and skip downloads. They fill the wrapper
  after hydration or when mounted in a browser-only app.

## Shared options

The `options` prop groups encoding settings under `matrix`. Pass renderer settings such as
`style`, `accessibility`, and `centerImage` as top-level options, as in this example.

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/solid';

const options: QRCodeSVGOptions = {
  matrix: {errorCorrectionLevel: 'H'},
  style: {moduleSize: 8, quietZone: 4, modules: rounded(), finder: finder({center: circle()})},
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};
```

Use the options type for the component you render.

| Component      | Options type             | Extra options                   |
| -------------- | ------------------------ | ------------------------------- |
| `QRCodeSVG`    | `QRCodeSVGOptions`       | None                            |
| `QRCodePNG`    | `QRCodePNGImageOptions`  | None                            |
| `QRCodeWebP`   | `QRCodeWebPImageOptions` | None                            |
| `QRCodeGIF`    | `QRCodeGIFImageOptions`  | `transparency.threshold`        |
| `QRCodeJPEG`   | `QRCodeJPEGImageOptions` | `quality`, `transparency.matte` |
| `QRCodeCanvas` | `QRCodeCanvasOptions`    | None                            |

- [Builder and matrix](https://qrcodesdk.dev/reference/builder/) covers the fields inside `matrix`.
- [Customize appearance](https://qrcodesdk.dev/guides/customize/) covers `style`.
- [Renderer outputs](https://qrcodesdk.dev/reference/renderers/) covers output-specific options.

Import [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as `wifiPayload()`, from `@qrcodesdk/solid`.
It also exports `qrcode()` and `QRCodeError`, to
[validate payloads before rendering](https://qrcodesdk.dev/reference/errors/#validate-before-rendering).

### Mixed-mode segmentation

Mixed-mode segmentation is opt-in. Import `automaticSegmenter` from `@qrcodesdk/solid` and set it as
`matrix.segmenter` when you configure the renderer.

```ts
import {type QRCodeSVGOptions, automaticSegmenter} from '@qrcodesdk/solid';

const options: QRCodeSVGOptions = {matrix: {mode: 'auto', segmenter: automaticSegmenter}};
```

### Keep options stable

Use signals or reactive props to update the payload and options. Components compare plain
options by value. Changes to `style`, `accessibility`, or other renderer options draw the
QR code again using the same matrix. Changes to the payload or `matrix` options encode
a new matrix.

Create factory values such as center images, symbols, and custom shapes once or in a memo.
Components compare those values by identity.

## Errors

Components throw `QRCodeError` for invalid payloads and options.

The SVG component reports errors while rendering. Canvas and image components report invalid
renderer options during component setup and payload problems in a browser effect. Use `ErrorBoundary` in Solid 1.9 or `Errored` in Solid 2 to display
a fallback. Validate user-controlled payloads before server rendering, and catch download errors
in the event handler that calls `download()`.

See [Check errors from framework packages](https://qrcodesdk.dev/reference/errors/#check-errors-from-framework-packages).

## Public API

```ts
import {
  type QRCodeAlignmentCenterShape,
  type QRCodeAlignmentOptions,
  type QRCodeAlignmentRingShape,
  type QRCodeAlignmentStyle,
  type QRCodeBaseProps,
  type QRCodeBuilder,
  type QRCodeCalendarPayload,
  QRCodeCanvas,
  type QRCodeCanvasAccessibilityOptions,
  type QRCodeCanvasCenterImage,
  type QRCodeCanvasOptions,
  type QRCodeCanvasProps,
  type QRCodeCenterImageLayout,
  type QRCodeCircleShapeOptions,
  type QRCodeColor,
  type QRCodeDataImageURL,
  type QRCodeDownloadHandle,
  type QRCodeEmailPayload,
  type QRCodeEncodingMode,
  QRCodeError,
  type QRCodeErrorCode,
  type QRCodeErrorCorrectionLevel,
  type QRCodeFinderCenterShape,
  type QRCodeFinderOptions,
  type QRCodeFinderRingShape,
  type QRCodeFinderStyle,
  QRCodeGIF,
  type QRCodeGIFImageOptions,
  type QRCodeGIFProps,
  type QRCodeGS1DigitalLinkPayload,
  type QRCodeGeoPayload,
  type QRCodeImageAccessibilityOptions,
  QRCodeJPEG,
  type QRCodeJPEGImageOptions,
  type QRCodeJPEGProps,
  type QRCodeKanji,
  type QRCodeMask,
  type QRCodeMatrix,
  type QRCodeMatrixOptions,
  type QRCodeMicroMask,
  type QRCodeMicroOptions,
  type QRCodeMicroVersion,
  type QRCodeMode,
  type QRCodeModulePattern,
  type QRCodeModuleShape,
  QRCodePNG,
  type QRCodePNGImageOptions,
  type QRCodePNGProps,
  type QRCodePayload,
  type QRCodePhonePayload,
  type QRCodeRMQRHeight,
  type QRCodeRMQROptions,
  type QRCodeRMQRVersion,
  type QRCodeRoundedShapeOptions,
  type QRCodeSMSPayload,
  QRCodeSVG,
  type QRCodeSVGAccessibilityOptions,
  type QRCodeSVGCenterImage,
  type QRCodeSVGCenterImageLayout,
  type QRCodeSVGOptions,
  type QRCodeSVGProps,
  type QRCodeSegment,
  type QRCodeSegmenter,
  type QRCodeSegmenterOptions,
  type QRCodeShape,
  type QRCodeShapePath,
  type QRCodeShapePiece,
  type QRCodeStandardMatrixOptions,
  type QRCodeStructuredAppendOptions,
  type QRCodeStructuredAppendPart,
  type QRCodeSymbol,
  type QRCodeSymbolMatrixOptions,
  type QRCodeVCardAddress,
  type QRCodeVCardEmail,
  type QRCodeVCardName,
  type QRCodeVCardPayload,
  type QRCodeVCardPhone,
  type QRCodeVersion,
  type QRCodeVisualStyle,
  QRCodeWebP,
  type QRCodeWebPImageOptions,
  type QRCodeWebPProps,
  type QRCodeWiFiEncryption,
  type QRCodeWiFiPayload,
  alignment,
  automaticSegmenter,
  calendarPayload,
  canvasCenterImage,
  circle,
  customShape,
  diagonal,
  emailPayload,
  finder,
  geoPayload,
  gs1DigitalLinkPayload,
  kanji,
  microQR,
  phonePayload,
  qrcode,
  rMQR,
  rounded,
  smsPayload,
  structuredAppend,
  svgCenterImage,
  vcardPayload,
  wifiPayload,
} from '@qrcodesdk/solid';
```

## Documentation

- [@qrcodesdk/solid](https://qrcodesdk.dev/packages/solid/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
- [SVG string renderer](https://qrcodesdk.dev/reference/renderers/svg/)
- [Image element renderers](https://qrcodesdk.dev/reference/renderers/image/)
- [Canvas element renderer](https://qrcodesdk.dev/reference/renderers/canvas/)
