---
title: Canvas element renderer
description: Reference for rendering an HTMLCanvasElement with QRCodeCanvasRenderer from @qrcodesdk/browser.
docType: reference

related:
  - ../../packages/browser.mdx
  - ./image.md
  - ../../guides/browser-usage.md
  - ../../guides/customize.md
  - ../../guides/center-images.md
  - ../../guides/download-or-save.md
---

`QRCodeCanvasRenderer` returns a `<canvas>` element. Use it to draw on the QR code, combine it with
other graphics, or read its pixels. To only show an image, use an [Image element
renderer](/reference/renderers/image/).

## Example

```ts
import {QRCodeCanvasRenderer} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

const canvas = qrcode('https://qrcodesdk.dev').render(QRCodeCanvasRenderer());
```

## Return value

A new `HTMLCanvasElement`. It is `style.moduleSize × (matrix.width + 2 × style.quietZone)` pixels
wide. The height follows from `matrix.height` in the same way.

Without a label, the canvas gets `aria-hidden="true"`, so screen readers skip it.

## Options

| Option                    | Type                      | Default         | Effect                                           |
| ------------------------- | ------------------------- | --------------- | ------------------------------------------------ |
| `style`                   | `QRCodeVisualStyle`       | shared defaults | Applies graphical dimensions, colors, and shapes |
| `accessibility.ariaLabel` | `string`                  | `undefined`     | Sets an `aria-label` attribute                   |
| `accessibility.title`     | `string`                  | `undefined`     | Sets a `title` attribute                         |
| `centerImage`             | `QRCodeCanvasCenterImage` | `undefined`     | Draws a center image from `canvasCenterImage()`  |

`style` takes the [shared visual style](/guides/customize/#shared-visual-style).

## Center image

The same center image works for Canvas and for every [Image element](/reference/renderers/image/).

```ts
import {QRCodeCanvasRenderer, canvasCenterImage} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

const logo = new Image();
logo.src = '/logo.png';
await logo.decode();

const canvas = qrcode('https://qrcodesdk.dev')
  .errorCorrectionLevel('H')
  .render(QRCodeCanvasRenderer({centerImage: canvasCenterImage(logo, {size: 0.3})}));
```

See [Add a center image](/guides/center-images/) for the layout options and other sources.

## Constraints

- The renderer needs the DOM. On a server, use [SVG](/reference/renderers/svg/) or
  [`@qrcodesdk/node`](/packages/node/).
- A center image must be loaded before you render. Otherwise, rendering throws `INVALID_IMAGE_SOURCE`.
