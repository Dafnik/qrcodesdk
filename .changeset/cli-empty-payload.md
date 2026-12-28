---
'@qrcodesdk/cli': patch
---

Breaking: Reject an empty payload with exit code 1 and write no file. `qrc "$UNSET" -o code.svg` used to write a QR code without content and exit with code 0. Payloads of only whitespace stay valid.
