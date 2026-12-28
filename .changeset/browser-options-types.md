---
'@qrcodesdk/browser': patch
---

Breaking: Remove the `QRCodeCanvasOptions`, `QRCodePNGImageOptions`, `QRCodeWebPImageOptions`, `QRCodeGIFImageOptions`, and `QRCodeJPEGImageOptions` types. Use the matching `...RendererOptions` types for the renderers, which never read `matrix`, and pass matrix options to `qrcode().options()`. The framework packages still export these types for their components.
