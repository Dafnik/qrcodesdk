---
'@qrcodesdk/browser': patch
---

Breaking: Replace the `@qrcodesdk/browser/image` and `@qrcodesdk/browser/svg` entry points with `@qrcodesdk/browser/download`, which exports `QRCodeDownloadImageRenderer` and `QRCodeDownloadSVGRenderer`. Imports from `@qrcodesdk/browser` do not change.
