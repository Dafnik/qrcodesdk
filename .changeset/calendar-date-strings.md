---
'@qrcodesdk/core': patch
---

Breaking: `calendarPayload()` throws `QRCodeError` with code `INVALID_PAYLOAD` when the `start` or `end` of an all-day event is not a string. An array with one date used to pass.
