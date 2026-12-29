---
title: Customize appearance
description: Set QR code dimensions, colors, module shapes, and finder and alignment patterns with shared styling options.
docType: guide

related:
  - ../reference/builder.mdx
  - ./center-images.md
  - ../reference/custom-renderers.md
  - ./troubleshooting.md
---

Every image renderer, and every framework component, takes the same `style` option. Styling changes
how the code looks, never what it contains. Terminal text has
[its own, smaller options](/reference/renderers/text/).

To try options visually, use the [Playground](/playground/).

## Apply a visual theme

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {circle, finder, rounded} from '@qrcodesdk/core/style';

const svg = qrcode('https://qrcodesdk.dev').render(
  QRCodeSVGRenderer({
    style: {
      moduleSize: 8,
      foreground: '#0f172a',
      modules: rounded(),
      finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#e11d48'}),
    },
    accessibility: {
      title: 'QRCodeSDK website',
      ariaLabel: 'Scan to open qrcodesdk.dev',
    },
  }),
);
```

Framework packages export the same factories, so import them from your package, such as
`import {finder, rounded} from '@qrcodesdk/react'`. Pass the style through the component's `options`.

## Shared visual style

| Property     | Default     | Validation and meaning                                            |
| ------------ | ----------- | ----------------------------------------------------------------- |
| `moduleSize` | `5`         | Pixels per module, a positive integer                             |
| `quietZone`  | `4`         | Light border in modules; 2 for Micro QR and rMQR codes            |
| `foreground` | `'#000000'` | Color of every dark module                                        |
| `background` | `'#ffffff'` | Color behind the code, including the quiet zone                   |
| `modules`    | square      | `QRCodeModuleShape`, such as `rounded()` or `circle()`            |
| `finder`     | square      | `QRCodeFinderStyle`, created with `finder({ring, center, color})` |
| `alignment`  | `modules`   | `QRCodeAlignmentStyle`, created with `alignment({ring, center})`  |

The output is `moduleSize × (matrix width + 2 × quietZone)` pixels wide.

Colors are `#RRGGBB` or `#RRGGBBAA`. GIF and JPEG cannot store partial transparency. See
[GIF](/reference/renderers/gif/#format-limits) and [JPEG](/reference/renderers/jpeg/#format-details).

## Module shapes

Import a shape from `@qrcodesdk/core/style` and pass it as `modules`. Omit `modules` to keep square
modules.

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {circle} from '@qrcodesdk/core/style';

const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer({style: {modules: circle()}}));
```

| Shape                | Option   | Default | Effect on modules                                                        |
| -------------------- | -------- | ------- | ------------------------------------------------------------------------ |
| `rounded({radius})`  | `radius` | `0.5`   | Rounds corners that face no dark neighbor; radius from `0` to `1` module |
| `diagonal({radius})` | `radius` | `0.5`   | Like `rounded()`, but only top-left and bottom-right corners round       |
| `circle({size})`     | `size`   | `1`     | Draws each module as a dot; diameter from `0.001` to `1` module          |

With `rounded()` and `diagonal()`, connected dark modules keep straight shared edges.

## Finder patterns

Finder patterns are the three large squares in the corners. Scanners use them to [locate the
code](/learn/how-qr-codes-work/#function-patterns). By default they stay square and use the
foreground color, even when `modules` has a shape. Pass `finder()` to shape or color them:

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {circle, finder, rounded} from '@qrcodesdk/core/style';

const svg = qrcode('https://qrcodesdk.dev').render(
  QRCodeSVGRenderer({
    style: {
      modules: circle(),
      finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#7c3aed'}),
    },
  }),
);
```

| Option   | Default    | Effect                                               |
| -------- | ---------- | ---------------------------------------------------- |
| `ring`   | square     | Shape of the 7 × 7 finder ring, such as `rounded()`  |
| `center` | square     | Shape of the 3 × 3 finder center, such as `circle()` |
| `color`  | foreground | One color for both rings and centers                 |

The ring and the center can take different shapes. The radius of `rounded()` and `diagonal()` scales
with the size of the piece, and `circle()` ignores its `size` here.

## Alignment patterns

From version 2, QR codes also contain smaller alignment patterns: a 5 × 5 ring around a single center
module.

By default they use the module shape and the foreground color. Pass `alignment()` to give them their
own shapes and color:

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';
import {alignment, circle, finder, rounded} from '@qrcodesdk/core/style';

const svg = qrcode('https://qrcodesdk.dev').render(
  QRCodeSVGRenderer({
    style: {
      modules: rounded(),
      finder: finder({ring: rounded({radius: 1}), center: circle(), color: '#7c3aed'}),
      alignment: alignment({ring: rounded({radius: 1}), center: circle(), color: '#7c3aed'}),
    },
  }),
);
```

| Option   | Default    | Effect                                                  |
| -------- | ---------- | ------------------------------------------------------- |
| `ring`   | square     | Shape of the 5 × 5 alignment ring, such as `rounded()`  |
| `center` | square     | Shape of the 1 × 1 alignment center, such as `circle()` |
| `color`  | foreground | One color for both rings and centers                    |

To make them square while `modules` has a shape, pass `alignment()` without options.

## Custom shapes

Use `customShape()` to define your own paths. Each piece is SVG path data in module units, measured
from the piece's top-left corner:

```ts
import {QRCodeSVGRenderer, type QRCodeShape, qrcode} from '@qrcodesdk/core';
import {alignment, customShape, finder} from '@qrcodesdk/core/style';

const dot = 'm.25 0h.5l.25 .25v.5l-.25 .25h-.5l-.25 -.25v-.5z';
const octagon: QRCodeShape = customShape({
  module: dot,
  finderRing: 'm1 0h5l1 1v5l-1 1h-5l-1 -1v-5zm0 1v5h5v-5z',
  finderCenter: 'm.75 0h1.5l.75 .75v1.5l-.75 .75h-1.5l-.75 -.75v-1.5z',
  alignmentRing: 'm1 0h3l1 1v3l-1 1h-3l-1 -1v-3zm0 1v3h3v-3z',
  alignmentCenter: dot,
});

const svg = qrcode('https://qrcodesdk.dev').render(
  QRCodeSVGRenderer({
    style: {
      modules: octagon,
      finder: finder({ring: octagon, center: octagon}),
      alignment: alignment({ring: octagon, center: octagon}),
    },
  }),
);
```

| Property          | Box   | Used by               | Meaning                                      |
| ----------------- | ----- | --------------------- | -------------------------------------------- |
| `module`          | 1 × 1 | `modules`             | One path for every module                    |
| `finderRing`      | 7 × 7 | `finder({ring})`      | The finder ring, including its 5 × 5 hole    |
| `finderCenter`    | 3 × 3 | `finder({center})`    | The finder center                            |
| `alignmentRing`   | 5 × 5 | `alignment({ring})`   | The alignment ring, including its 3 × 3 hole |
| `alignmentCenter` | 1 × 1 | `alignment({center})` | The alignment center                         |

Each place reads only its own property. A shape used in one place can omit the others. For example,
this module shape draws a hexagon:

```ts
import {type QRCodeModuleShape, customShape} from '@qrcodesdk/core/style';

const hexagon: QRCodeModuleShape = customShape({
  module: 'm.5 0 .5 .25v.5l-.5 .25-.5-.25v-.5z',
});
```

### Path rules

- Use only the relative `m`, `l`, `h`, `v`, `c`, `a`, and `z` commands.
- Close every subpath.
- Stay inside the piece's box from the table above. Curves and arcs count with their full extent.
- Pieces are filled with the even-odd rule. A second subpath inside the first cuts a hole, like the
  5 × 5 hole of the finder ring above.

## Scan reliability

Not every valid style is easy to scan. Watch out for:

- transparent colors or low contrast;
- a small or missing quiet zone;
- small `circle()` sizes, or custom shapes that leave little of each module dark;
- large center images.

Test the final displayed or printed QR code with the devices and at the sizes your users have.
