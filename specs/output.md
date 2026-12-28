# Output

## Renderers

A renderer is a function that takes a matrix and returns output. Its factory takes the options,
checks them, and prepares what can be reused, so one renderer can draw many codes.

Core has SVG and text because both are plain strings. SVG is the recommended default for screens and
print: it stays sharp at any size and needs no platform API.

A download renderer wraps another renderer. It has no styling of its own.

## Image encoders

Core contains its own encoders for PNG, WebP, GIF, and JPEG. They exist for three reasons:

- no third-party dependencies
- identical bytes from identical pixels, on every platform
- output where no image API exists, such as Hermes

They encode QR codes well: few colors, large flat areas, and a center image. They are not
general-purpose encoders. WebP is lossless, GIF has one frame, and JPEG is baseline. Do not add
features that a QR code does not need.

| Output         | Pixels drawn by | Encoded by                                          |
| -------------- | --------------- | --------------------------------------------------- |
| Browser PNG    | Canvas          | The browser: lossless everywhere and no bundle cost |
| Browser others | Canvas          | Core                                                |
| Node.js        | Core            | Core, with `node:zlib` for PNG                      |
| React Native   | Core            | Core                                                |

Raster output outside the browser is limited to 67,108,864 pixels, so a huge size fails with an error
instead of exhausting memory.

## Accessibility

Output without a label is decorative and hidden from assistive technology. The SDK does not invent a
label, because only the application knows what the code is for. A label makes the output an image with
that name.

Option names follow each platform, such as `ariaLabel` and `title` for SVG and Canvas, and `alt` for
Image elements.

## Custom renderers

A custom renderer is any function that takes the matrix. It gets the modules and their roles and
draws them itself. It does not receive styling.
