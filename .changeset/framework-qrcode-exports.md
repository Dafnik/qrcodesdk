---
'@qrcodesdk/angular': patch
'@qrcodesdk/react': patch
'@qrcodesdk/react-native': patch
'@qrcodesdk/svelte': patch
'@qrcodesdk/vue': patch
---

Export `qrcode()` and `QRCodeError`, with the types `QRCodeErrorCode`, `QRCodeMatrix`, and `QRCodeBuilder`. Validating payloads and checking `instanceof QRCodeError` no longer need a direct `@qrcodesdk/core` dependency.
