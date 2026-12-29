<!-- Generated from apps/docs/src/content/docs/packages/vue.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/vue

[![Open @qrcodesdk/vue on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/vue?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/vue) ![@qrcodesdk/vue version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/vue?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/vue install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/vue?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/vue download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/vue?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/vue source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/vue?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/vue)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground/?package=vue)**

Vue components that render QR codes as inline SVG, as PNG, WebP, GIF, or JPEG Image elements, or as
Canvas elements.

## Install

```sh
npm install @qrcodesdk/vue
```

```sh
pnpm add @qrcodesdk/vue
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/vue
```

**bun**

```sh
bun add @qrcodesdk/vue
```

**yarn**

```sh
yarn add @qrcodesdk/vue
```

</details>

## Quick start

Import a component in a Vue single-file component:

```vue
<script setup lang="ts">
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/vue';

const options: QRCodeSVGOptions = {
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};
</script>

<template>
  <figure>
    <QRCodeSVG payload="https://qrcodesdk.dev" :options="options" />
    <figcaption>
      Scan the code or open
      <a href="https://qrcodesdk.dev">qrcodesdk.dev</a>
    </figcaption>
  </figure>
</template>
```

`ariaLabel` names the QR code for screen readers. Without it, they skip the code, so leave it out
only when nearby content already explains it. The image components take `alt` instead.

## Version compatibility

| @qrcodesdk/vue | Vue      |
| -------------- | -------- |
| `0.x.x`        | `^3.3.0` |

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

| Prop                                             | Type                       | Description                                                                                                               |
| ------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `payload`                                        | `string \| number`         | Required QR code payload.                                                                                                 |
| `options`                                        | Component-specific options | Optional `matrix` options and renderer options, such as `QRCodeSVGOptions` for `QRCodeSVG`.                               |
| `class`, `style`, other attributes and listeners | Fallthrough attributes     | Applied to the wrapper `<div>` that contains the output element. `innerHTML`, `innerText`, and `textContent` are dropped. |
| Template `ref`                                   | `QRCodeDownloadHandle`     | Exposes `download(filename?)` on every component except `QRCodeCanvas`, which exposes nothing.                            |

Use `QRCodeSVG` unless you need an image file. See
[Choose a file format](https://qrcodesdk.dev/guides/download-or-save/#choose-a-file-format) for the differences.

## Live examples

### SVG

```vue
<script setup lang="ts">
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/vue';

const options: QRCodeSVGOptions = {
  accessibility: {
    title: 'QR code for qrcodesdk.dev',
    ariaLabel: 'Scan to open qrcodesdk.dev',
  },
};
</script>

<template>
  <QRCodeSVG payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### PNG

```vue
<script setup lang="ts">
import {QRCodePNG, type QRCodePNGImageOptions} from '@qrcodesdk/vue';

const options: QRCodePNGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};
</script>

<template>
  <QRCodePNG payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### WebP

```vue
<script setup lang="ts">
import {QRCodeWebP, type QRCodeWebPImageOptions} from '@qrcodesdk/vue';

const options: QRCodeWebPImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};
</script>

<template>
  <QRCodeWebP payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### GIF

```vue
<script setup lang="ts">
import {QRCodeGIF, type QRCodeGIFImageOptions} from '@qrcodesdk/vue';

const options: QRCodeGIFImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};
</script>

<template>
  <QRCodeGIF payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### JPEG

```vue
<script setup lang="ts">
import {QRCodeJPEG, type QRCodeJPEGImageOptions} from '@qrcodesdk/vue';

const options: QRCodeJPEGImageOptions = {
  style: {moduleSize: 8, quietZone: 4},
  quality: 90,
  accessibility: {
    alt: 'QR code: scan to open qrcodesdk.dev',
  },
};
</script>

<template>
  <QRCodeJPEG payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### Canvas

```vue
<script setup lang="ts">
import {QRCodeCanvas, type QRCodeCanvasOptions} from '@qrcodesdk/vue';

const options: QRCodeCanvasOptions = {
  style: {
    moduleSize: 8,
    quietZone: 4,
    foreground: '#111827',
    background: '#ffffff',
  },
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};
</script>

<template>
  <QRCodeCanvas payload="https://qrcodesdk.dev" :options="options" />
</template>
```

### PNG download

```vue
<script setup lang="ts">
import {ref} from 'vue';

import {QRCodePNG, type QRCodeDownloadHandle, type QRCodePNGImageOptions} from '@qrcodesdk/vue';

const qrcode = ref<QRCodeDownloadHandle | null>(null);
const options: QRCodePNGImageOptions = {
  accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
};
</script>

<template>
  <QRCodePNG ref="qrcode" payload="https://qrcodesdk.dev" :options="options" />
  <button type="button" @click="qrcode?.download('qrcodesdk')">Download PNG</button>
</template>
```

## Center images

Load the image, and store it in a `shallowRef`. Pass `canvasCenterImage(image)` as
`options.centerImage` once it is ready. `QRCodeSVG` takes `svgCenterImage()` with a data URL
instead. See the [complete example](https://qrcodesdk.dev/guides/center-images/#vue).

## Download files

Every component except `QRCodeCanvas` has a `download(filename?)` method. Get it through a template
`ref`. See the [example](https://qrcodesdk.dev/guides/download-or-save/#download-from-vue).

## Server-side rendering

`QRCodeSVG` renders on the server. The image and Canvas components need the DOM, so they render an empty
wrapper on the server and fill it in the browser.

## Options

`matrix` holds the [encoding options](https://qrcodesdk.dev/reference/builder/#matrix-options). The options for the
output, such as [`style`](https://qrcodesdk.dev/guides/customize/), sit next to it:

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/vue';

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

`@qrcodesdk/vue` also exports the [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as `wifiPayload()`, and
`qrcode()`, to [validate payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering).

### Keep options stable

Components compare plain objects by value, so you can write options inline. Create center images,
shapes, symbols, and other values from a function in `<script setup>`, not in the template or a
`computed()`. Otherwise, the QR code renders again every time.

Changing a property of an object that is not reactive has no effect.

## Errors

Components throw [`QRCodeError`](https://qrcodesdk.dev/reference/errors/) for invalid payloads and options. Catch them with
`onErrorCaptured()` in a parent component or with `app.config.errorHandler`. For server-side rendering,
[validate payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering) from users first.

Wrap calls to `download()` in your own `try`/`catch`.

## Documentation

- [@qrcodesdk/vue](https://qrcodesdk.dev/packages/vue/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
