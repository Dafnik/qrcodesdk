---
title: Add a center image
description: Prepare image sources and configure their size, padding, and background clearing.
docType: guide

related:
  - ./customize.md
  - ../reference/renderers/svg.md
  - ../reference/renderers/canvas.md
  - ../reference/renderers/png.mdx
  - ./troubleshooting.md
---

A center image covers some of the encoded modules. To keep the code readable:

- Use high error correction: `.errorCorrectionLevel('H')` or `errorCorrectionLevel: 'H'`.
- Start with a small image, around `size: 0.2` to `0.3`.
- Test the result with real scanners, at the smallest size you will show or print.

## Configure the center image

Create the center image with the [factory for your output](#prepare-the-source). This example embeds a
small SVG logo as a data URL:

```ts
import {type QRCodeDataImageURL, QRCodeSVGRenderer, qrcode, svgCenterImage} from '@qrcodesdk/core';

const logo: QRCodeDataImageURL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#e11d48"/></svg>',
)}`;

const svg = qrcode('https://qrcodesdk.dev')
  .errorCorrectionLevel('H')
  .render(
    QRCodeSVGRenderer({
      centerImage: svgCenterImage(logo, {size: 0.3, padding: 1, clearBackground: true}),
    }),
  );
```

All factories take these layout options:

| Option            | Default | Accepted value                                 | Meaning                                                                 |
| ----------------- | ------: | ---------------------------------------------- | ----------------------------------------------------------------------- |
| `size`            |   `0.3` | finite number greater than `0` and at most `1` | Image box relative to the shorter matrix side, excluding the quiet zone |
| `padding`         |     `1` | non-negative finite number                     | Cleared space around the image, in modules                              |
| `clearBackground` |  `true` | `boolean`                                      | Removes every module the image or its padding touches                   |

The image fits inside a centered square without cropping. For SVG output, also pass the source width
divided by its height as `aspectRatio` if the image is not square. The cleared area then follows the
image instead of the square.

:::note[Pass the original value]
Create the center image with the factory from the same package as the renderer or component, and pass on
the value it returns. Renderers [reject](/guides/troubleshooting/#the-center-image-is-rejected) copies
made with object spread, JSON, or `structuredClone()`.
:::

## Prepare the source

QRCodeSDK does not fetch URLs or read files, so load the image yourself:

| Output                                | Factory                                              | Source                                                       |
| ------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------ |
| SVG                                   | `svgCenterImage()` from `@qrcodesdk/core`            | An embedded `data:image/...` URL                             |
| Browser Canvas and Image elements     | `canvasCenterImage()` from `@qrcodesdk/browser`      | A loaded image, canvas, video frame, or `ImageBitmap`        |
| Node.js PNG, WebP, GIF, and JPEG      | `rasterCenterImage()` from `@qrcodesdk/node`         | The bytes of a PNG file                                      |
| React Native SVG                      | `svgCenterImage()` from `@qrcodesdk/react-native`    | A bundled asset, `{uri}` object, or embedded raster data URL |
| React Native PNG, WebP, GIF, and JPEG | `rasterCenterImage()` from `@qrcodesdk/react-native` | The bytes of a PNG file                                      |

### Embedded data URL for SVG

In Node.js, read the file and convert its bytes to a data URL:

```ts
import {readFile} from 'node:fs/promises';

import {type QRCodeDataImageURL, QRCodeSVGRenderer, qrcode, svgCenterImage} from '@qrcodesdk/core';

const bytes = await readFile('./logo.png');
const source = `data:image/png;base64,${bytes.toString('base64')}` as QRCodeDataImageURL;

const svg = qrcode('https://qrcodesdk.dev')
  .errorCorrectionLevel('H')
  .render(QRCodeSVGRenderer({centerImage: svgCenterImage(source, {size: 0.3})}));
```

In a browser, use `FileReader.readAsDataURL()` on a `Blob` or uploaded `File`.

`svgCenterImage()` does not check the image inside the data URL. Validate uploaded images before you
embed them.

### Loaded browser image source

Decode the image before you render:

```ts
import {QRCodeCanvasRenderer, canvasCenterImage} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

const source = new Image();
source.src = '/logo.png';
await source.decode();

const canvas = qrcode('https://qrcodesdk.dev')
  .errorCorrectionLevel('H')
  .render(QRCodeCanvasRenderer({centerImage: canvasCenterImage(source, {size: 0.3})}));
```

- If the image fails to load, `image.decode()` rejects. See
  [The center image fails to load](/guides/troubleshooting/#the-center-image-fails-to-load).
- An image from another origin must be loaded with CORS. See
  [The canvas is tainted](/guides/troubleshooting/#the-canvas-is-tainted).

### PNG bytes for Node.js raster output

```ts
import {readFile} from 'node:fs/promises';

import {qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer, QRCodeWebPRenderer, rasterCenterImage} from '@qrcodesdk/node';

const centerImage = rasterCenterImage(await readFile('./logo.png'), {size: 0.3});
const builder = qrcode('https://qrcodesdk.dev').errorCorrectionLevel('H');

const png = builder.render(QRCodePNGRenderer({centerImage}));
const webp = builder.render(QRCodeWebPRenderer({centerImage}));
```

One center image works for many renders and for every format. Use a source that is at least as large as
the image box in pixels, so it stays sharp.

## Use it in framework components

Load and decode the image in your application state, and pass the options once it is ready. The PNG,
WebP, GIF, JPEG, and Canvas components take `canvasCenterImage()`, and the SVG components take
`svgCenterImage()`.

These examples leave out error handling. In production, catch a failed `image.decode()` and keep showing
the QR code without the image.

### Angular

```angular-ts
import {Component, signal} from '@angular/core';

import {QRCodePNG, type QRCodePNGImageOptions, canvasCenterImage} from '@qrcodesdk/angular';

@Component({
  selector: 'app-qrcode-with-logo',
  imports: [QRCodePNG],
  template: `
    @if (options(); as options) {
      <qrcode-png [options]="options" payload="https://qrcodesdk.dev" />
    } @else {
      <button (click)="loadLogo('/logo.png')" type="button">Load logo</button>
    }
  `,
})
export class QRCodeWithLogo {
  readonly options = signal<QRCodePNGImageOptions | undefined>(undefined);

  async loadLogo(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();
    this.options.set({
      matrix: {errorCorrectionLevel: 'H'},
      centerImage: canvasCenterImage(image, {size: 0.3}),
    });
  }
}
```

### React

In Next.js, create center images inside a Client Component. They cannot be passed from a Server
Component.

```tsx
'use client';

import {useState} from 'react';

import {QRCodePNG, type QRCodePNGImageOptions, canvasCenterImage} from '@qrcodesdk/react';

export function QRCodeWithLogo() {
  const [options, setOptions] = useState<QRCodePNGImageOptions>();

  async function loadLogo(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();
    setOptions({
      matrix: {errorCorrectionLevel: 'H'},
      centerImage: canvasCenterImage(image, {size: 0.3}),
    });
  }

  return options ? (
    <QRCodePNG payload="https://qrcodesdk.dev" options={options} />
  ) : (
    <button type="button" onClick={() => void loadLogo('/logo.png')}>
      Load logo
    </button>
  );
}
```

### React Native

`QRCodeSVG` loads a bundled asset itself:

```tsx
import {QRCodeSVG, type QRCodeSVGOptions, svgCenterImage} from '@qrcodesdk/react-native';

const options: QRCodeSVGOptions = {
  matrix: {errorCorrectionLevel: 'H'},
  centerImage: svgCenterImage(require('./logo.png'), {size: 0.3}),
};

export function QRCodeWithLogo() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

### Solid

```tsx
import {Show, createSignal} from 'solid-js';

import {QRCodePNG, type QRCodePNGImageOptions, canvasCenterImage} from '@qrcodesdk/solid';

export function QRCodeWithLogo() {
  const [options, setOptions] = createSignal<QRCodePNGImageOptions>();

  async function loadLogo(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();
    setOptions({
      matrix: {errorCorrectionLevel: 'H'},
      centerImage: canvasCenterImage(image, {size: 0.3}),
    });
  }

  return (
    <Show
      when={options()}
      keyed
      fallback={
        <button type="button" onClick={() => void loadLogo('/logo.png')}>
          Load logo
        </button>
      }>
      {(preparedOptions) => <QRCodePNG payload="https://qrcodesdk.dev" options={preparedOptions} />}
    </Show>
  );
}
```

### Svelte

```svelte
<script lang="ts">
  import {QRCodePNG, type QRCodePNGImageOptions, canvasCenterImage} from '@qrcodesdk/svelte';

  let source = $state<HTMLImageElement>();
  const options: QRCodePNGImageOptions | undefined = $derived(
    source
      ? {matrix: {errorCorrectionLevel: 'H'}, centerImage: canvasCenterImage(source, {size: 0.3})}
      : undefined,
  );

  async function loadLogo(url: string) {
    const image = new Image();
    image.src = url;
    await image.decode();
    source = image;
  }
</script>

{#if options}
  <QRCodePNG payload="https://qrcodesdk.dev" {options} />
{:else}
  <button type="button" onclick={() => loadLogo('/logo.png')}>Load logo</button>
{/if}
```

### Vue

```vue
<script setup lang="ts">
import {computed, shallowRef} from 'vue';

import {QRCodePNG, type QRCodePNGImageOptions, canvasCenterImage} from '@qrcodesdk/vue';

const source = shallowRef<HTMLImageElement>();
const options = computed<QRCodePNGImageOptions | undefined>(() =>
  source.value
    ? {
        matrix: {errorCorrectionLevel: 'H'},
        centerImage: canvasCenterImage(source.value, {size: 0.3}),
      }
    : undefined,
);

async function loadLogo(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  source.value = image;
}
</script>

<template>
  <QRCodePNG v-if="options" payload="https://qrcodesdk.dev" :options="options" />
  <button v-else type="button" @click="loadLogo('/logo.png')">Load logo</button>
</template>
```
