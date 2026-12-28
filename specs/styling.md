# Styling

## One style, every graphical output

A shared style works the same in SVG, Canvas, PNG, WebP, GIF, JPEG, and React Native. It ships in all
of them together or not at all. Geometry and colors must match. Antialiasing may differ where the
browser draws.

Terminal text has its own smaller style with only what a terminal can show.

Options that belong to one format stay with that format's renderer, such as JPEG quality, the GIF
transparency threshold, and PNG compression.

## Defaults

Black square modules on white, a module size of 5, and the quiet zone each standard requires: 4
modules for standard QR, 2 for Micro QR and rMQR. Defaults favor scanning over looks.

`moduleSize` is whole pixels per module, not a final width. See
[ADR 0046](../docs/adr/0046-size-output-by-module.md).

## Shapes

Shapes are values from factories such as `rounded()`, `circle()`, and `customShape()`, imported from
`@qrcodesdk/core/style`. They are not strings, so unused shapes stay out of the bundle and custom
shapes work exactly like built-in ones.

- Each piece stays within its own box. Drawing never overlaps, so translucent colors do not stack.
- Finder patterns stay square unless `finder()` styles them.
- In rMQR codes, the finder sub-pattern also stays square unless `alignment()` styles it. Scanners
  need it to locate the code.

## Center images

A center image fits inside a square sized from the shorter side of the symbol and keeps its
proportions. By default it takes 30% of that side and clears the modules behind it plus one module
of padding.

Each output has its own factory because each needs a different source: a data URL for SVG, a loaded
image for Canvas, and PNG bytes for raster output. The application loads the image. See
[ADR 0047](../docs/adr/0047-do-not-load-input-resources.md).

## Scan reliability

Any valid style is rendered as asked, even when it may not scan. The SDK does not reject it, warn
about it, or adjust it. The docs explain the risks and tell developers to test the final result. See
[ADR 0048](../docs/adr/0048-do-not-adjust-risky-styling.md).

## Out of scope

Frames, captions, background images, and animation. Gradients may come later if they look the same in
every graphical output.
