---
'@qrcodesdk/node': patch
'@qrcodesdk/react-native': patch
---

`rasterCenterImage()` rejects PNG files with more than 4,096 chunks with `QRCodeError` code `INVALID_IMAGE_SOURCE`, which limits the work that a crafted file can cause.
