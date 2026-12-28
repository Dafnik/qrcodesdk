---
'@qrcodesdk/browser': patch
'@qrcodesdk/core': patch
'@qrcodesdk/node': patch
'@qrcodesdk/react-native': patch
---

Center images that are not square clear only the modules behind the fitted image and its padding, instead of a square. Canvas, Image element, and raster output read the aspect ratio from the image. For SVG output, pass the image width divided by its height as `aspectRatio` in the layout of `svgCenterImage()`; without it, the box stays square. Core and React Native export the new `QRCodeSVGCenterImageLayout` type.
