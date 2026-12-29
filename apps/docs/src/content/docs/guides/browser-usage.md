---
title: Render QR codes in the browser
description: Choose SVG, Image, or Canvas output, insert it into the DOM, and keep browser-rendered QR codes accessible and responsive.
docType: guide

related:
  - ../packages/browser.mdx
  - ../reference/renderers/image.md
  - ../reference/renderers/canvas.md
  - ./customize.md
  - ./download-or-save.md
---

This guide adds QR codes to a page without a framework. With Angular, React, Solid, Svelte, or Vue, use
the [framework components](/getting-started/choose-your-setup/#choose-a-package) instead.

## Choose a browser output

| Output | Package              | Returns             | Best for                                                 |
| ------ | -------------------- | ------------------- | -------------------------------------------------------- |
| SVG    | `@qrcodesdk/core`    | `string`            | Inline markup that scales cleanly. The default choice.   |
| Image  | `@qrcodesdk/browser` | `HTMLImageElement`  | A regular `<img>` with `alt` text (PNG, WebP, GIF, JPEG) |
| Canvas | `@qrcodesdk/browser` | `HTMLCanvasElement` | Drawing, compositing, pixel access, or manual export     |

Start with SVG. It stays sharp at any size and also renders on a server. Image and Canvas output
need the DOM, so in a server-rendered app, create them after hydration.

## SVG string

`QRCodeSVGRenderer` returns SVG markup as a string:

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const svg = qrcode('https://qrcodesdk.dev').render(
  QRCodeSVGRenderer({
    accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
  }),
);

const container = document.querySelector('#qrcode');

if (container) {
  container.innerHTML = svg;
}
```

```html
<div id="qrcode"></div>
```

The renderer escapes labels, and the payload never appears in the markup. Do not add unescaped user
input to the SVG or the HTML around it yourself.

## Image element

The Image renderers return a new `<img>` element with the image in a data URL. Pick a renderer by file
format:

| Renderer                  | Entry point               | Format                                          |
| ------------------------- | ------------------------- | ----------------------------------------------- |
| `QRCodePNGImageRenderer`  | `@qrcodesdk/browser/png`  | PNG, encoded by the browser                     |
| `QRCodeWebPImageRenderer` | `@qrcodesdk/browser/webp` | Lossless WebP, usually the smallest file        |
| `QRCodeGIFImageRenderer`  | `@qrcodesdk/browser/gif`  | GIF, 256 colors, on/off transparency            |
| `QRCodeJPEGImageRenderer` | `@qrcodesdk/browser/jpeg` | Lossy JPEG on a solid matte, for JPEG-only uses |

See [Image element renderers](/reference/renderers/image/) for their options and limits.

```ts
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const image = qrcode('https://qrcodesdk.dev').render(
  QRCodePNGImageRenderer({
    accessibility: {
      alt: 'QR code: scan to open qrcodesdk.dev',
      title: 'Scan to open qrcodesdk.dev',
    },
  }),
);

image.className = 'qrcode';
document.querySelector('#qrcode')?.append(image);
```

```html
<div id="qrcode"></div>
```

```css
.qrcode {
  display: block;
  width: min(100%, 20rem);
  height: auto;
}
```

### Copy it to the clipboard

```html
<button id="copy-qrcode" type="button">Copy QR code</button>
<p id="copy-status" role="status"></p>
```

```ts
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const renderer = QRCodePNGImageRenderer();
const status = document.querySelector('#copy-status');

document.querySelector('#copy-qrcode')?.addEventListener('click', async () => {
  const image = qrcode('https://qrcodesdk.dev').render(renderer);

  try {
    // Call write() synchronously in the click handler and pass the Blob as a promise.
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': fetch(image.src).then((response) => response.blob()),
      }),
    ]);
    if (status) status.textContent = 'QR code copied.';
  } catch {
    if (status) status.textContent = 'Copying failed. Download the QR code instead.';
  }
});
```

The Clipboard API needs HTTPS. Use PNG, the only image type browsers reliably accept.

## Canvas element

`QRCodeCanvasRenderer` returns a new `<canvas>` element. Use it to draw on the QR code or combine it
with other graphics:

```ts
import {QRCodeCanvasRenderer} from '@qrcodesdk/browser';
import {qrcode} from '@qrcodesdk/core';

const canvas = qrcode('https://qrcodesdk.dev').render(
  QRCodeCanvasRenderer({
    accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
  }),
);
document.querySelector('#qrcode')?.append(canvas);
```

```html
<div id="qrcode"></div>
```

## Replace a rendered QR code

When the payload changes, render again and replace the old output:

```ts
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const container = document.querySelector('#qrcode');

export function updateQRCode(payload: string) {
  const image = qrcode(payload).render(
    QRCodePNGImageRenderer({accessibility: {alt: `QR code: scan to open ${payload}`}}),
  );

  container?.replaceChildren(image);
}
```

## Label it

Give every meaningful QR code an accessible name:

- **SVG and Canvas:** set `accessibility.ariaLabel`. Without a label, they get
  `aria-hidden="true"`.
- **Image:** set `accessibility.alt`. Without it, the image gets an empty `alt` and counts as
  decorative.

Leave it unlabeled only when nearby content already explains it, such as a visible link to the same
URL.

## Size it responsively

Renderers set a fixed `width` and `height`. Let CSS shrink the output and keep its aspect ratio:

```css
.qrcode-container {
  display: block;
  width: min(100%, 20rem);
}

.qrcode-container > :is(svg, img, canvas) {
  display: block;
  width: 100%;
  height: auto;
}
```

This CSS also works with framework components. Pass the class to the component.

SVG stays sharp at any size. Image and Canvas output stays sharp only up to its pixel size. Set
`style.moduleSize` so the output is at least as wide as the largest CSS width × the device pixel
ratio (2 or 3 on most phones).

Keep text, borders, and other elements out of the quiet zone, the light border around the code.
