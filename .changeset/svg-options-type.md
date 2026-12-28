---
'@qrcodesdk/core': patch
---

Breaking: Remove the `QRCodeSVGOptions` type. Use `QRCodeSVGRendererOptions` for `QRCodeSVGRenderer()`, which never read `matrix`, and pass matrix options to `qrcode().options()`. The framework packages still export `QRCodeSVGOptions` for their components.
