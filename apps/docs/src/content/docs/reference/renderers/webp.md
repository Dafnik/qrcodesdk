---
title: WebP Buffer renderer
description: Reference for rendering a lossless WebP Buffer with QRCodeWebPRenderer from @qrcodesdk/node.
docType: reference

related:
  - ../../packages/node.mdx
  - ./png.mdx
  - ./gif.md
  - ./jpeg.md
  - ../../guides/customize.md
  - ../../guides/center-images.md
  - ../../guides/download-or-save.md
  - ../../guides/server-output.md
---

`QRCodeWebPRenderer` returns a lossless WebP file as a Node.js `Buffer`. It has the same pixels as a
[PNG](/reference/renderers/png/) and is usually much smaller: about 310 bytes instead of 1.1 KB for a
default QR code. Choose PNG when a destination, such as an older email client, does not accept WebP.

## Example

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodeWebPRenderer} from '@qrcodesdk/node';

const webp = qrcode('https://qrcodesdk.dev').render(QRCodeWebPRenderer());
```

## Return value

A Node.js `Buffer` with a complete WebP file. The image is
`style.moduleSize × (matrix.width + 2 × style.quietZone)` pixels wide. The height follows from
`matrix.height` in the same way.

## Options

| Option        | Type                      | Default         | Effect                                           |
| ------------- | ------------------------- | --------------- | ------------------------------------------------ |
| `style`       | `QRCodeVisualStyle`       | shared defaults | Applies graphical dimensions, colors, and shapes |
| `centerImage` | `QRCodeRasterCenterImage` | `undefined`     | Draws a center image from `rasterCenterImage()`  |

## Constraints

- The center image must be a PNG file, also for WebP output.
- The [size limit](/reference/renderers/png/#constraints) is the same as for PNG.
