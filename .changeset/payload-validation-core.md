---
'@qrcodesdk/core': patch
---

Breaking: The builder validates the payload at runtime. A payload that is neither a string nor a number, such as `undefined`, `null`, or an object, throws `QRCodeError` with code `INVALID_PAYLOAD` instead of encoding text such as `undefined` or `[object Object]`. So does `qrcode().matrix()` without a payload. Text with an unpaired UTF-16 surrogate also throws `INVALID_PAYLOAD` instead of encoding U+FFFD.

Payloads longer than 7,089 characters, the most that any QR code holds, throw `PAYLOAD_TOO_LARGE` before they are segmented or encoded, so oversized input no longer costs time and memory in `automaticSegmenter`.
