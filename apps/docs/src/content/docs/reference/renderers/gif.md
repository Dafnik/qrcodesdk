---
title: GIF Buffer renderer
description: Reference for rendering a single-frame GIF Buffer with QRCodeGIFRenderer from @qrcodesdk/node.
docType: reference

related:
  - ../../packages/node.mdx
  - ./png.mdx
  - ./webp.md
  - ./jpeg.md
  - ../../guides/customize.md
  - ../../guides/center-images.md
  - ../../guides/download-or-save.md
  - ../../guides/server-output.md
---

`QRCodeGIFRenderer` returns a GIF file as a Node.js `Buffer`. Use it only for destinations that need
GIF. Otherwise, prefer [PNG](/reference/renderers/png/) or [WebP](/reference/renderers/webp/).

## Example

```ts
import {qrcode} from '@qrcodesdk/core';
import {QRCodeGIFRenderer} from '@qrcodesdk/node';

const gif = qrcode('https://qrcodesdk.dev').render(QRCodeGIFRenderer());
```

## Return value

A Node.js `Buffer` with a complete GIF file. The image is
`style.moduleSize × (matrix.width + 2 × style.quietZone)` pixels wide. The height follows from
`matrix.height` in the same way.

## Options

| Option                   | Type                      | Default         | Effect                                                   |
| ------------------------ | ------------------------- | --------------- | -------------------------------------------------------- |
| `style`                  | `QRCodeVisualStyle`       | shared defaults | Applies graphical dimensions, colors, and shapes         |
| `transparency.threshold` | integer `0`–`256`         | `128`           | Pixels with a lower alpha value become fully transparent |
| `centerImage`            | `QRCodeRasterCenterImage` | `undefined`     | Draws a center image from `rasterCenterImage()`          |

## Format limits

- **256 colors.** Images with more colors are reduced. This can change a photo in the center, but
  the module and background colors stay exact.
- **No partial transparency.** Every pixel is transparent or opaque, so curved edges on a transparent
  background look rough.

## Constraints

- The center image must be a PNG file, also for GIF output.
- The [size limit](/reference/renderers/png/#constraints) is the same as for PNG.
