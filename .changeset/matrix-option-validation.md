---
'@qrcodesdk/core': patch
---

Breaking: The builder validates the `version`, `mask`, `errorCorrectionLevel`, `mode`, `eci`, and `symbol` matrix options at runtime and throws `QRCodeError` with code `INVALID_OPTIONS` for values that the types do not allow. An unknown `mode` used to throw `PAYLOAD_TOO_LARGE` or `INVALID_PAYLOAD`, and a non-boolean `eci`, such as `'false'`, counted as `true`. Micro QR and rMQR codes accept only an unset or `false` `eci`.
