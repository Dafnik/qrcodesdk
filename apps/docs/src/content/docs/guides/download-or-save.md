---
title: Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG
description: Choose SVG, PNG, WebP, GIF, or JPEG, trigger browser and framework downloads, export Canvas, or write files in Node.js.
docType: guide

related:
  - ../reference/renderers/index.mdx
  - ../reference/renderers/browser-downloads.mdx
  - ../packages/cli.mdx
  - ./server-output.md
---

Pick a file format, then follow the section for your runtime or framework.

## Choose a file format

| Format | Pick it when                                                      | Available from                        |
| ------ | ----------------------------------------------------------------- | ------------------------------------- |
| SVG    | It must scale cleanly, stay editable, or stay text                | `@qrcodesdk/core` (`string`)          |
| PNG    | You need raster bytes with the widest support                     | Browser Image or Canvas, Node.js, CLI |
| WebP   | File size matters. Usually much smaller than PNG                  | Browser Image, Node.js, CLI           |
| GIF    | The destination only accepts GIF                                  | Browser Image, Node.js, CLI           |
| JPEG   | The destination only accepts JPEG, or the center image is a photo | Browser Image, Node.js, CLI           |

All formats take the same styling options. Raster formats have a fixed pixel size, so set
`style.moduleSize` high enough for your largest display or
[print size](#size-a-file-for-print).

## Download in the browser

Call a download renderer from a user action, such as a button click. For SVG:

```ts
import {QRCodeDownloadSVGRenderer} from '@qrcodesdk/browser';
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

qrcode('https://qrcodesdk.dev').render(
  QRCodeDownloadSVGRenderer({
    renderer: QRCodeSVGRenderer(),
    filename: 'qrcodesdk',
  }),
);
```

For a raster file, wrap an Image renderer with `QRCodeDownloadImageRenderer()`:

```ts
import {QRCodeDownloadImageRenderer} from '@qrcodesdk/browser/download';
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

qrcode('https://qrcodesdk.dev').render(
  QRCodeDownloadImageRenderer({
    renderer: QRCodePNGImageRenderer(),
    filename: 'qrcodesdk',
  }),
);
```

For WebP, GIF, or JPEG, pass `QRCodeWebPImageRenderer()`, `QRCodeGIFImageRenderer()`, or
`QRCodeJPEGImageRenderer()` instead.

If nothing happens, see [A download does nothing](/guides/troubleshooting/#a-download-does-nothing).

## Download from Angular

Call `download(filename?)` through a template reference on an SVG, PNG, WebP, GIF, or JPEG
component:

```angular-html
<qrcode-svg #qrcodeSvg payload="https://qrcodesdk.dev" />
<button (click)="qrcodeSvg.download('qrcodesdk')" type="button">Download SVG</button>

<qrcode-png #qrcodePng payload="https://qrcodesdk.dev" />
<button (click)="qrcodePng.download('qrcodesdk')" type="button">Download PNG</button>

<qrcode-webp #qrcodeWebp payload="https://qrcodesdk.dev" />
<button (click)="qrcodeWebp.download('qrcodesdk')" type="button">Download WebP</button>
```

## Download from React

`QRCodeSVG`, `QRCodePNG`, `QRCodeWebP`, `QRCodeGIF`, and `QRCodeJPEG` expose `download(filename?)`
through a ref:

```tsx
import {useRef} from 'react';

import {type QRCodeDownloadHandle, QRCodePNG} from '@qrcodesdk/react';

export function DownloadQRCode() {
  const qrcode = useRef<QRCodeDownloadHandle>(null);

  return (
    <>
      <button type="button" onClick={() => qrcode.current?.download('qrcodesdk')}>
        Download PNG
      </button>
      <QRCodePNG ref={qrcode} payload="https://qrcodesdk.dev" />
    </>
  );
}
```

## Save from React Native

React Native has no downloads. The PNG, WebP, GIF, and JPEG components expose `toDataURL()` through
a `ref` instead. Pass the base64 data to a file system or sharing library. See
[Save or share](/packages/react-native/#save-or-share).

## Download from Solid

Pass a callback to `ref` on an SVG, PNG, WebP, GIF, or JPEG component to receive its download
handle after mounting.

```tsx
import {QRCodePNG, type QRCodeDownloadHandle} from '@qrcodesdk/solid';

export function DownloadQRCode() {
  let qrcode: QRCodeDownloadHandle | undefined;

  return (
    <>
      <QRCodePNG ref={(handle) => (qrcode = handle)} payload="https://qrcodesdk.dev" />
      <button type="button" onClick={() => qrcode?.download('qrcodesdk')}>
        Download PNG
      </button>
    </>
  );
}
```

## Download from Svelte

Call `download(filename?)` on an SVG, PNG, WebP, GIF, or JPEG component bound with `bind:this`:

```svelte
<script lang="ts">
  import {type QRCodeDownloadHandle, QRCodePNG} from '@qrcodesdk/svelte';

  let qrcode: QRCodeDownloadHandle | undefined;
</script>

<button type="button" onclick={() => qrcode?.download('qrcodesdk')}>Download PNG</button>
<QRCodePNG bind:this={qrcode} payload="https://qrcodesdk.dev" />
```

## Download from Vue

Call `download(filename?)` through a template ref on an SVG, PNG, WebP, GIF, or JPEG component:

```vue
<script setup lang="ts">
import {ref} from 'vue';

import {type QRCodeDownloadHandle, QRCodePNG} from '@qrcodesdk/vue';

const qrcode = ref<QRCodeDownloadHandle | null>(null);
</script>

<template>
  <button type="button" @click="qrcode?.download('qrcodesdk')">Download PNG</button>
  <QRCodePNG ref="qrcode" payload="https://qrcodesdk.dev" />
</template>
```

## Export a Canvas manually

If you already draw on a Canvas, export it with `toBlob()`:

```ts
import {QRCodeCanvasRenderer} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

const canvas = qrcode('https://qrcodesdk.dev').render(QRCodeCanvasRenderer());

canvas.toBlob((blob) => {
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'qrcodesdk.png';
  link.click();
  // Some browsers start the download asynchronously; revoking at once can cancel it.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}, 'image/png');
```

If a cross-origin center image tainted the Canvas, `toBlob()` throws a `SecurityError`. See
[The canvas is tainted](/guides/troubleshooting/#the-canvas-is-tainted).

## Save from Node.js

Write SVG as UTF-8 text. Write PNG, WebP, GIF, and JPEG `Buffer`s as they are:

```ts
import {writeFile} from 'node:fs/promises';

import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {
  QRCodeGIFRenderer,
  QRCodeJPEGRenderer,
  QRCodePNGRenderer,
  QRCodeWebPRenderer,
} from '@qrcodesdk/node';

await writeFile('qrcode.svg', qrcode('SVG').render(QRCodeSVGRenderer()), 'utf8');
await writeFile('qrcode.png', qrcode('PNG').render(QRCodePNGRenderer()));
await writeFile('qrcode.webp', qrcode('WebP').render(QRCodeWebPRenderer()));
await writeFile('qrcode.gif', qrcode('GIF').render(QRCodeGIFRenderer()));
await writeFile('qrcode.jpg', qrcode('JPEG').render(QRCodeJPEGRenderer()));
```

### From the command line

The [CLI](/packages/cli/) writes all these formats with `--output`. For raster files, pass
`--module-size 8 --quiet-zone 4`, because the CLI defaults to one pixel per module.

## Size a file for print

Prefer SVG for print. It has no pixel size, so you set the printed width in your layout tool.

For a raster file, work out `style.moduleSize` from the printed width and the printer resolution.
Example: 30 mm wide at 300 DPI.

1. Read the matrix width for your payload and matrix options:
   `qrcode('https://qrcodesdk.dev').matrix().width` is `25` modules.
2. Add the quiet zone on both sides: `25 + 2 × 4 = 33` modules.
3. Convert the printed width to pixels: `30 ÷ 25.4 × 300 ≈ 354` pixels.
4. Divide and round **up**: `354 ÷ 33 ≈ 10.7`, so use `moduleSize: 11`.

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodePNGRenderer} from '@qrcodesdk/node';

const png = qrcode('https://qrcodesdk.dev').render(
  QRCodePNGRenderer({style: {moduleSize: 11, quietZone: 4}}),
);
```

Print a test copy at the final size and scan it with several phones from your readers' distance. If it
scans slowly, print it larger, shorten the payload, or remove the center image.
