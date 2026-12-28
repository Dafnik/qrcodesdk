---
'@qrcodesdk/vue': patch
---

Type the components on every supported Vue version. With Vue 3.3 and 3.4, the published types resolved to `any` and accepted wrong props. Template refs now include the `download()` method of every component except `QRCodeCanvas`.
