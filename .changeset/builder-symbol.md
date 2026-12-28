---
'@qrcodesdk/core': patch
---

Breaking: Rename the builder method `.errorCorrection()` to `.errorCorrectionLevel()`, like its matrix option.

Add `.symbol()` to the builder to select a symbol type, such as `qrcode('12345').symbol(microQR())`. Call it without an argument to return to a standard QR code.
