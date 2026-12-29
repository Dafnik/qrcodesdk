<!-- Generated from apps/docs/src/content/docs/packages/svelte.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/svelte

[![Open @qrcodesdk/svelte on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/svelte?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/svelte) ![@qrcodesdk/svelte version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/svelte?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/svelte install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/svelte?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/svelte download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/svelte?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/svelte source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/svelte?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/svelte)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground/?package=svelte)**

Svelte components that render QR codes as inline SVG, as PNG, WebP, GIF, or JPEG Image elements, or
as Canvas elements.

## Install

```sh
npm install @qrcodesdk/svelte
```

```sh
pnpm add @qrcodesdk/svelte
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/svelte
```

**bun**

```sh
bun add @qrcodesdk/svelte
```

**yarn**

```sh
yarn add @qrcodesdk/svelte
```

</details>

## Quick start

Import a component in a Svelte component:

```svelte
<script lang="ts">
  import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/svelte';

  const options: QRCodeSVGOptions = {
    accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
  };
</script>

<figure>
  <QRCodeSVG payload="https://qrcodesdk.dev" {options} />
  <figcaption>
    Scan the code or open
    <a href="https://qrcodesdk.dev">qrcodesdk.dev</a>
  </figcaption>
</figure>
```

`ariaLabel` names the QR code for screen readers. Without it, they skip the code, so leave it out
only when nearby content already explains it. The image components take `alt` instead.

## Version compatibility

| @qrcodesdk/svelte | Svelte   |
| ----------------- | -------- |
| `0.x.x`           | `^5.0.0` |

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

| Prop                                       | Type                             | Description                                                                                    |
| ------------------------------------------ | -------------------------------- | ---------------------------------------------------------------------------------------------- |
| `payload`                                  | `string \| number`               | Required QR code payload.                                                                      |
| `options`                                  | Component-specific options       | Optional `matrix` options and renderer options, such as `QRCodeSVGOptions` for `QRCodeSVG`.    |
| `class`, `style`, other `<div>` attributes | `HTMLAttributes<HTMLDivElement>` | Spread onto the wrapper `<div>` that contains the output element. `children` is not accepted.  |
| `bind:this`                                | `QRCodeDownloadHandle`           | Exposes `download(filename?)` on every component except `QRCodeCanvas`, which exports nothing. |

Use `QRCodeSVG` unless you need an image file. See
[Choose a file format](https://qrcodesdk.dev/guides/download-or-save/#choose-a-file-format) for the differences.

## Live examples

### SVG

```svelte
<script lang="ts">
  import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/svelte';

  const options: QRCodeSVGOptions = {
    style: {moduleSize: 8, quietZone: 4},
    accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
  };
</script>

<QRCodeSVG payload="https://qrcodesdk.dev" {options} />
```

### PNG

```svelte
<script lang="ts">
  import {QRCodePNG, type QRCodePNGImageOptions} from '@qrcodesdk/svelte';

  const options: QRCodePNGImageOptions = {
    style: {moduleSize: 8, quietZone: 4},
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  };
</script>

<QRCodePNG payload="https://qrcodesdk.dev" {options} />
```

### WebP

```svelte
<script lang="ts">
  import {QRCodeWebP, type QRCodeWebPImageOptions} from '@qrcodesdk/svelte';

  const options: QRCodeWebPImageOptions = {
    style: {moduleSize: 8, quietZone: 4},
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  };
</script>

<QRCodeWebP payload="https://qrcodesdk.dev" {options} />
```

### GIF

```svelte
<script lang="ts">
  import {QRCodeGIF, type QRCodeGIFImageOptions} from '@qrcodesdk/svelte';

  const options: QRCodeGIFImageOptions = {
    style: {moduleSize: 8, quietZone: 4},
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  };
</script>

<QRCodeGIF payload="https://qrcodesdk.dev" {options} />
```

### JPEG

```svelte
<script lang="ts">
  import {QRCodeJPEG, type QRCodeJPEGImageOptions} from '@qrcodesdk/svelte';

  const options: QRCodeJPEGImageOptions = {
    style: {moduleSize: 8, quietZone: 4},
    quality: 90,
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  };
</script>

<QRCodeJPEG payload="https://qrcodesdk.dev" {options} />
```

### Canvas

```svelte
<script lang="ts">
  import {QRCodeCanvas, type QRCodeCanvasOptions} from '@qrcodesdk/svelte';

  const options: QRCodeCanvasOptions = {
    style: {moduleSize: 8, quietZone: 4},
    accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
  };
</script>

<QRCodeCanvas payload="https://qrcodesdk.dev" {options} />
```

### PNG download

```svelte
<script lang="ts">
  import {
    QRCodePNG,
    type QRCodeDownloadHandle,
    type QRCodePNGImageOptions,
  } from '@qrcodesdk/svelte';

  let qrcode: QRCodeDownloadHandle | undefined;
  const options: QRCodePNGImageOptions = {
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  };
</script>

<QRCodePNG bind:this={qrcode} payload="https://qrcodesdk.dev" {options} />
<button type="button" onclick={() => qrcode?.download('qrcodesdk')}>Download PNG</button>
```

## Center images

Load the image, and store it in `$state`. Pass `canvasCenterImage(image)` as `options.centerImage`
once it is ready. `QRCodeSVG` takes `svgCenterImage()` with a data URL instead. See the [complete
example](https://qrcodesdk.dev/guides/center-images/#svelte).

## Download files

Every component except `QRCodeCanvas` has a `download(filename?)` method. Get it through
`bind:this`. See the [example](https://qrcodesdk.dev/guides/download-or-save/#download-from-svelte).

## Server-side rendering

`QRCodeSVG` renders on the server. The image and Canvas components need the DOM, so they render an empty
wrapper on the server and fill it in the browser.

## Options

`matrix` holds the [encoding options](https://qrcodesdk.dev/reference/builder/#matrix-options). The options for the
output, such as [`style`](https://qrcodesdk.dev/guides/customize/), sit next to it:

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/svelte';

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

`@qrcodesdk/svelte` also exports the [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as
`wifiPayload()`, and `qrcode()`, to [validate
payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering).

### Keep options stable

Components compare plain objects by value, so you can write options inline. Create center images,
shapes, symbols, and other values from a function in the `<script>` block, not inline in the markup.
Otherwise, the QR code renders again every time.

Changing a property of an object that is not `$state` has no effect.

## Errors

Components throw [`QRCodeError`](https://qrcodesdk.dev/reference/errors/) for invalid payloads and options. From Svelte
5.3, catch them with a `<svelte:boundary>`:

```svelte
<svelte:boundary onerror={(error) => console.error(error)}>
  <QRCodeSVG payload="https://qrcodesdk.dev" />

  {#snippet failed()}
    <p>This QR code could not be rendered.</p>
  {/snippet}
</svelte:boundary>
```

Boundaries do not work during server-side rendering, so [validate
payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering) from users first. Do the same in Svelte 5.0
to 5.2, which have no boundaries.

Wrap calls to `download()` in your own `try`/`catch`.

## Documentation

- [@qrcodesdk/svelte](https://qrcodesdk.dev/packages/svelte/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
