---
title: SVG string renderer
description: Reference for rendering a scalable SVG string with QRCodeSVGRenderer from @qrcodesdk/core.
docType: reference

related:
  - ../../packages/core.mdx
  - ../../guides/customize.md
  - ../../guides/center-images.md
  - ../../guides/browser-usage.md
  - ../../guides/server-output.md
---

`QRCodeSVGRenderer` returns an SVG string that stays sharp at every size. Use it by default for web
pages and print. For email, use a [PNG](/reference/renderers/png/), because many email clients do
not show SVG.

## Example

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());
```

## Return value

A complete `<svg>` element as a `string`, with a `width`, `height`, and `viewBox`. Without a label,
it gets `aria-hidden="true"`, so screen readers skip it. Label every QR code unless nearby content
already explains it.

## Options

| Option                    | Type                   | Default         | Effect                                           |
| ------------------------- | ---------------------- | --------------- | ------------------------------------------------ |
| `style`                   | `QRCodeVisualStyle`    | shared defaults | Applies graphical dimensions, colors, and shapes |
| `accessibility.ariaLabel` | `string`               | `undefined`     | Sets `aria-label` and `role="img"`               |
| `accessibility.title`     | `string`               | `undefined`     | Adds a child `<title>` and `role="img"`          |
| `centerImage`             | `QRCodeSVGCenterImage` | `undefined`     | Embeds a center image from `svgCenterImage()`    |

## Center image

Create the `centerImage` value with `svgCenterImage(source, layout?)` from `@qrcodesdk/core`:

```ts
import {QRCodeSVGRenderer, qrcode, svgCenterImage} from '@qrcodesdk/core';

// A red circle with a viewBox, so it scales to the image box.
const logo =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMCAxMCI+PGNpcmNsZSBjeD0iNSIgY3k9IjUiIHI9IjUiIGZpbGw9IiNlMTFkNDgiLz48L3N2Zz4=';
const svg = qrcode('https://qrcodesdk.dev')
  .errorCorrectionLevel('H')
  .render(QRCodeSVGRenderer({centerImage: svgCenterImage(logo, {size: 0.3})}));
```

See [Add a center image](/guides/center-images/) for the layout options and other sources.

## Constraints

- The renderer escapes labels and image URLs. Do not add unescaped user input to the returned string
  yourself.
- `svgCenterImage()` accepts only embedded `data:image/...` URLs and does not check the image inside.
  Validate uploaded images before you embed them.
