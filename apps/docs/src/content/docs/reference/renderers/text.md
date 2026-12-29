---
title: Terminal text renderer
description: Reference for compact, full, and ANSI terminal strings from QRCodeTextRenderer.
docType: reference

related:
  - ../../packages/core.mdx
  - ../../packages/cli.mdx
  - ../../guides/troubleshooting.md
---

`QRCodeTextRenderer` prints a QR code in a terminal or log. To print one from a shell, use the
[CLI](/packages/cli/).

## Example

```ts
import {QRCodeTextRenderer, qrcode} from '@qrcodesdk/core';

const text = qrcode('HELLO WORLD').render(
  QRCodeTextRenderer({
    style: {moduleSize: 1, quietZone: 2},
    layout: 'compact',
    ansi: true,
  }),
);

console.log(text);
```

:::tip[Use one cell per module in terminals]
The default `moduleSize` of 5 is made for images and prints codes wider than most terminals. Pass
`style: {moduleSize: 1, quietZone: 2}`, as above.
:::

## Return value

A `string` with lines separated by `\n`, without a trailing newline:

| Output                    | Dark modules                             | Light modules                            |
| ------------------------- | ---------------------------------------- | ---------------------------------------- |
| `'compact'` layout        | Half-block glyphs `▀`, `▄`, and `█`      | Spaces                                   |
| `'full'` layout           | `██` per module                          | Two spaces per module                    |
| `ansi: true`              | Glyphs drawn in `ansi.foreground`        | Cells filled with `ansi.background`      |
| `ansi.mode: 'background'` | Two spaces filled with `ansi.foreground` | Two spaces filled with `ansi.background` |

### Without ANSI

The glyphs take the terminal's text color. On a dark theme, the code then looks inverted, and many
scanners cannot read it. Enable `ansi` when you do not control the theme.

## Options

| Option             | Type                               | Default        | Effect                                                                    |
| ------------------ | ---------------------------------- | -------------- | ------------------------------------------------------------------------- |
| `style.moduleSize` | `number`                           | `5`            | Cells per module                                                          |
| `style.quietZone`  | `number`                           | Symbol minimum | Light border in modules: 4 for standard QR codes, 2 for Micro QR and rMQR |
| `layout`           | `'compact' \| 'full'`              | `'compact'`    | `'compact'` packs two rows per line; `'full'` uses two cells per module   |
| `ansi`             | `boolean \| QRCodeTextANSIOptions` | `false`        | `true` or an ANSI options object enables 24-bit ANSI colors               |
| `ansi.mode`        | `'blocks' \| 'background'`         | `'blocks'`     | `'blocks'` colors glyphs; `'background'` uses colored spaces              |
| `ansi.foreground`  | `QRCodeColor`                      | `'#000000'`    | Color of dark modules                                                     |
| `ansi.background`  | `QRCodeColor`                      | `'#ffffff'`    | Color of light modules                                                    |

`ansi.mode: 'background'` always uses full cells, so it cannot be combined with `layout`.

## Constraints

- The renderer does not check whether the output is a terminal or `NO_COLOR` is set. Decide in your code
  when to enable `ansi`.
- Fonts with gaps between block glyphs can break the code. `ansi.mode: 'background'` uses only
  spaces and avoids this.
