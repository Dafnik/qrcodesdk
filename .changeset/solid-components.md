---
'@qrcodesdk/solid': patch
---

Add `@qrcodesdk/solid`, which renders QR codes in SolidJS 1.9 and 2 with the `QRCodeSVG`, `QRCodePNG`, `QRCodeWebP`, `QRCodeGIF`, `QRCodeJPEG`, and `QRCodeCanvas` components. Every component takes a `payload` and an `options` prop and passes other attributes to its wrapper element. `QRCodeSVG` also renders on the server.

The SVG and image components pass a handle with a `download()` method to `ref`. Invalid payloads and options throw `QRCodeError` to the closest error boundary.

The package re-exports `qrcode`, `QRCodeError`, the style helpers, center-image factories, `kanji`, `automaticSegmenter`, `microQR`, `rMQR`, and the payload helpers, together with their types.
