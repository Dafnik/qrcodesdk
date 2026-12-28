---
'@qrcodesdk/angular': patch
'@qrcodesdk/react': patch
'@qrcodesdk/react-native': patch
'@qrcodesdk/svelte': patch
'@qrcodesdk/vue': patch
---

Breaking: The components throw `QRCodeError` with code `INVALID_PAYLOAD` when `payload` is `undefined`, `null`, or another value that is neither a string nor a number. They used to render a QR code of its text, such as `undefined`. Render the component only once the payload has loaded.
