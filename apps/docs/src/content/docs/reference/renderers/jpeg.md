---
title: JPEG Buffer renderer
description: Reference for rendering a baseline JPEG Buffer with QRCodeJPEGRenderer from @qrcodesdk/node.
docType: reference

related:
  - ../../packages/node.mdx
  - ./png.mdx
  - ./webp.md
  - ./gif.md
  - ../../guides/customize.md
  - ../../guides/center-images.md
  - ../../guides/download-or-save.md
  - ../../guides/server-output.md
---

`QRCodeJPEGRenderer` returns a JPEG file as a Node.js `Buffer`. Use it for destinations that only accept
JPEG, or when the [center image](/guides/center-images/) is a photo. Otherwise, prefer
[PNG](/reference/renderers/png/) or [WebP](/reference/renderers/webp/), which are sharper and usually
smaller.

## Example

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodeJPEGRenderer} from '@qrcodesdk/node';

const jpeg = qrcode('https://qrcodesdk.dev').render(QRCodeJPEGRenderer());
```

## Return value

A Node.js `Buffer` with a complete JPEG file. The image is
`style.moduleSize × (matrix.width + 2 × style.quietZone)` pixels wide. The height follows from
`matrix.height` in the same way.

## Options

| Option               | Type                      | Default         | Effect                                           |
| -------------------- | ------------------------- | --------------- | ------------------------------------------------ |
| `style`              | `QRCodeVisualStyle`       | shared defaults | Applies graphical dimensions, colors, and shapes |
| `quality`            | integer `1`–`100`         | `92`            | Trades file size for detail                      |
| `transparency.matte` | opaque `QRCodeColor`      | `'#ffffff'`     | Color that transparent pixels are blended onto   |
| `centerImage`        | `QRCodeRasterCenterImage` | `undefined`     | Draws a center image from `rasterCenterImage()`  |

A lower `quality` gives a smaller file with blurrier edges. Test with your scanners before you go below
about `75`.

## Format details

- **Lossy.** Edges of modules are slightly blurred.
- **No transparency.** Transparent pixels are blended onto `transparency.matte`. Set it to the color
  of the page behind the QR code.

## Smaller files

JPEG compresses blocks of 8 × 8 pixels. Choose a `style.moduleSize` that is a multiple of 8, so that
every block has a single color:

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodeJPEGRenderer} from '@qrcodesdk/node';

const jpeg = qrcode('https://qrcodesdk.dev').render(QRCodeJPEGRenderer({style: {moduleSize: 8}}));
```

| `style.moduleSize` | Image size       | JPEG size |
| ------------------ | ---------------- | --------- |
| `4`                | 132 × 132 pixels | 3.0 KB    |
| `5`                | 165 × 165 pixels | 9.7 KB    |
| `8`                | 264 × 264 pixels | 870 bytes |

Sizes are for `https://qrcodesdk.dev` at the default quality and quiet zone.

Rounded modules and center images still add detail, so they save less.

## Constraints

- The center image must be a PNG file, also for JPEG output.
- The [size limit](/reference/renderers/png/#constraints) is the same as for PNG.
