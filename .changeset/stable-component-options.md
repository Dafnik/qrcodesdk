---
'@qrcodesdk/angular': patch
'@qrcodesdk/react': patch
'@qrcodesdk/react-native': patch
'@qrcodesdk/svelte': patch
'@qrcodesdk/vue': patch
---

Components compare options by value. New but equal `options` objects, such as inline literals, no longer re-encode the QR code or recreate its renderer.
