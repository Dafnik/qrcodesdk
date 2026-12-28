---
'@qrcodesdk/react-native': patch
---

Respect the accessibility props of the wrapper `View`. `aria-label` and `accessibilityLabel` now name the QR code like `options.accessibility.ariaLabel`, and explicit accessibility props win over the defaults. A QR code named only through these props used to stay hidden from screen readers.

Add the `onError` prop to the image components. It is called when the native `Image` fails to load the encoded QR code.

Breaking: Replace the `QRCodeSVGAccessibilityOptions` and `QRCodeImageAccessibilityOptions` types with `QRCodeAccessibilityOptions`.
