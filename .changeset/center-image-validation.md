---
'@qrcodesdk/browser': patch
'@qrcodesdk/core': patch
'@qrcodesdk/node': patch
'@qrcodesdk/react-native': patch
---

Breaking: Renderers and components throw `QRCodeError` with code `INVALID_OPTIONS` when `centerImage` is not a value from their own center-image factory, such as `svgCenterImage()`. They used to leave the image out without an error. This also reports a center image that comes from a second installed copy of the package, and copies made with object spread or `structuredClone()`.
