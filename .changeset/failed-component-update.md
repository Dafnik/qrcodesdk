---
'@qrcodesdk/angular': patch
'@qrcodesdk/react': patch
'@qrcodesdk/svelte': patch
'@qrcodesdk/vue': patch
---

Image and Canvas components, and the Svelte and Vue `QRCodeSVG` components, remove the previous QR code when an update fails, such as for a payload that is too large. The outdated QR code used to stay visible.
