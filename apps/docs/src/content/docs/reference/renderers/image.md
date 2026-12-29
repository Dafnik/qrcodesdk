---
title: Image element renderers
description: Reference for rendering an HTMLImageElement backed by a PNG, WebP, GIF, or JPEG data URL with @qrcodesdk/browser.
docType: reference

related:
  - ../../packages/browser.mdx
  - ./canvas.md
  - ./browser-downloads.mdx
  - ../../guides/browser-usage.md
  - ../../guides/customize.md
  - ../../guides/center-images.md
---

The Image element renderers return an `<img>` element with the QR code in a data URL. Choose one by
format:

| Renderer                  | Entry point               | Choose it for                                  |
| ------------------------- | ------------------------- | ---------------------------------------------- |
| `QRCodePNGImageRenderer`  | `@qrcodesdk/browser/png`  | The default choice                             |
| `QRCodeWebPImageRenderer` | `@qrcodesdk/browser/webp` | The smallest file, without loss of quality     |
| `QRCodeGIFImageRenderer`  | `@qrcodesdk/browser/gif`  | Destinations that only accept GIF              |
| `QRCodeJPEGImageRenderer` | `@qrcodesdk/browser/jpeg` | Destinations that only accept JPEG, and photos |

WebP also works in Safari, because QRCodeSDK brings its own encoder.

## Example

```ts
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const image = qrcode('https://qrcodesdk.dev').render(
  QRCodePNGImageRenderer({accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'}}),
);
```

## Return value

A new `HTMLImageElement`. Its `width` and `height` match the encoded image. Without `accessibility.alt`,
it gets an empty `alt`, so screen readers skip it.

## Options

All four renderers accept these options:

| Option                    | Type                      | Default         | Effect                                                 |
| ------------------------- | ------------------------- | --------------- | ------------------------------------------------------ |
| `style`                   | `QRCodeVisualStyle`       | shared defaults | Applies graphical dimensions, colors, and shapes       |
| `accessibility.alt`       | `string`                  | `''`            | Sets the Image element's `alt` property                |
| `accessibility.ariaLabel` | `string`                  | `undefined`     | Sets `aria-label`, which overrides `alt`. Prefer `alt` |
| `accessibility.title`     | `string`                  | `undefined`     | Sets the Image element's `title` property              |
| `centerImage`             | `QRCodeCanvasCenterImage` | `undefined`     | Draws a center image from `canvasCenterImage()`        |

See [Customize appearance](/guides/customize/) for `style`, and
[Add a center image](/guides/center-images/) for `centerImage`.

`QRCodeGIFImageRenderer` adds one option:

| Option                   | Type              | Default | Effect                                                   |
| ------------------------ | ----------------- | ------- | -------------------------------------------------------- |
| `transparency.threshold` | integer `0`–`256` | `128`   | Pixels with a lower alpha value become fully transparent |

`QRCodeJPEGImageRenderer` adds two options:

| Option               | Type                 | Default     | Effect                                         |
| -------------------- | -------------------- | ----------- | ---------------------------------------------- |
| `quality`            | integer `1`–`100`    | `92`        | Trades file size for detail                    |
| `transparency.matte` | opaque `QRCodeColor` | `'#ffffff'` | Color that transparent pixels are blended onto |

## GIF

GIF has at most 256 colors, and every pixel is either transparent or opaque. See
[Format limits](/reference/renderers/gif/#format-limits).

## JPEG

JPEG slightly blurs module edges and has no transparency. A `style.moduleSize` that is a multiple of
8 gives [much smaller files](/reference/renderers/jpeg/#smaller-files).

## Constraints

- The renderers need the DOM. On a server, use [SVG](/reference/renderers/svg/) or
  [`@qrcodesdk/node`](/packages/node/).
- A center image must be loaded before you render. Otherwise, rendering throws `INVALID_IMAGE_SOURCE`.
- A center image from another origin needs CORS. See
  [The canvas is tainted](/guides/troubleshooting/#the-canvas-is-tainted).
- WebP images are limited to 16,384 pixels per side, and GIF and JPEG images to 65,535. Larger output
  throws `RENDER_FAILED`.
