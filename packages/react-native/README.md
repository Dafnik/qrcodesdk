<!-- Generated from apps/docs/src/content/docs/packages/react-native.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/react-native

[![Open @qrcodesdk/react-native on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/react-native?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/react-native) ![@qrcodesdk/react-native version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/react-native?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/react-native install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/react-native?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/react-native download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/react-native?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/react-native source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/react-native?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/react-native)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground)**

React Native components that render QR codes with
[react-native-svg](https://github.com/software-mansion/react-native-svg), or as PNG, WebP, GIF, or
JPEG images. They work in Expo and bare React Native apps on iOS and Android, without native code of
their own.

## Install

```sh
npm install @qrcodesdk/react-native react-native-svg
```

```sh
pnpm add @qrcodesdk/react-native react-native-svg
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/react-native react-native-svg
```

**bun**

```sh
bun add @qrcodesdk/react-native react-native-svg
```

**yarn**

```sh
yarn add @qrcodesdk/react-native react-native-svg
```

</details>

In an Expo app, install react-native-svg with `npx expo install react-native-svg` so that it matches
your SDK version.

## Quick start

```tsx
import {QRCodeSVG, type QRCodeSVGOptions} from '@qrcodesdk/react-native';

const options: QRCodeSVGOptions = {
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};

export function App() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

`ariaLabel` names the QR code for screen readers. Without it, they skip the code.

## Version compatibility

| @qrcodesdk/react-native | React Native | React     | react-native-svg |
| ----------------------- | ------------ | --------- | ---------------- |
| `0.x.x`                 | `>=0.79.0`   | `^19.0.0` | `>=15.0.0`       |

Use the react-native-svg version that supports your React Native release.

## Components

| Component    | Output                                   | Options type             | Extra options                   |
| ------------ | ---------------------------------------- | ------------------------ | ------------------------------- |
| `QRCodeSVG`  | react-native-svg `Svg` with `Path`s      | `QRCodeSVGOptions`       | None                            |
| `QRCodePNG`  | `Image` with a PNG `data:` URL           | `QRCodePNGImageOptions`  | None                            |
| `QRCodeWebP` | `Image` with a lossless WebP `data:` URL | `QRCodeWebPImageOptions` | None                            |
| `QRCodeGIF`  | `Image` with a GIF `data:` URL           | `QRCodeGIFImageOptions`  | `transparency.threshold`        |
| `QRCodeJPEG` | `Image` with a JPEG `data:` URL          | `QRCodeJPEGImageOptions` | `quality`, `transparency.matte` |

Prefer `QRCodeSVG`. It is the fastest and stays sharp at any size. The image components encode the
image in JavaScript, so use them only to save or share a file.

The QR code is `style.moduleSize` points per module. On Android, GIF and WebP can need
[extra native modules](https://reactnative.dev/docs/image#gif-and-webp-support-on-android).

### Component props

| Prop      | Type                                           | Description                         |
| --------- | ---------------------------------------------- | ----------------------------------- |
| `payload` | `QRCodePayload`                                | Text or a safe integer to encode    |
| `options` | The component's options type                   | Matrix, style, and renderer options |
| `ref`     | `QRCodeImageHandle`, image components only     | Reads the encoded `data:` URL       |
| `onLoad`  | `ImageProps['onLoad']`, image components only  | The native image loaded             |
| `onError` | `ImageProps['onError']`, image components only | The native image failed to load     |
| Other     | `ViewProps`                                    | Applied to the wrapper `View`       |

### Accessibility

Name the QR code with `options.accessibility.ariaLabel`, or with the `aria-label` or
`accessibilityLabel` prop:

```tsx
<QRCodePNG payload="https://qrcodesdk.dev" accessibilityLabel="Scan to open qrcodesdk.dev" />
```

`aria-label` wins over `accessibilityLabel`, which wins over the option.

## Center images

`QRCodeSVG` takes `svgCenterImage()` with a bundled asset, a `{uri}` object, or an embedded raster
data URL. SVG images are not supported.

```tsx
import {QRCodeSVG, type QRCodeSVGOptions, svgCenterImage} from '@qrcodesdk/react-native';

const options: QRCodeSVGOptions = {
  matrix: {errorCorrectionLevel: 'H'},
  centerImage: svgCenterImage(require('./logo.png'), {size: 0.25}),
};

export function BrandedQRCode() {
  return <QRCodeSVG payload="https://qrcodesdk.dev" options={options} />;
}
```

The image components take `rasterCenterImage()` with the bytes of a PNG file. See
[Add a center image](https://qrcodesdk.dev/guides/center-images/) for the layout options.

## Save or share

The image components have a `toDataURL()` method on their `ref`. Pass its result to a file system or
sharing library:

```tsx
import {useRef} from 'react';
import {Button, View} from 'react-native';

import {type QRCodeImageHandle, QRCodePNG} from '@qrcodesdk/react-native';

export function ShareableQRCode({onSave}: {onSave: (dataURL: string) => void}) {
  const qrcode = useRef<QRCodeImageHandle>(null);

  return (
    <View>
      <QRCodePNG payload="https://qrcodesdk.dev" ref={qrcode} />
      <Button title="Save" onPress={() => qrcode.current && onSave(qrcode.current.toDataURL())} />
    </View>
  );
}
```

The base64 data starts after the first comma.

## Options

`matrix` holds the [encoding options](https://qrcodesdk.dev/reference/builder/#matrix-options). The options for the
output, such as [`style`](https://qrcodesdk.dev/guides/customize/), sit next to it:

```ts
import {type QRCodeSVGOptions, circle, finder, rounded} from '@qrcodesdk/react-native';

const options: QRCodeSVGOptions = {
  matrix: {errorCorrectionLevel: 'H'},
  style: {moduleSize: 8, modules: rounded(), finder: finder({center: circle()})},
  accessibility: {ariaLabel: 'Scan to open qrcodesdk.dev'},
};
```

`@qrcodesdk/react-native` also exports the [payload helpers](https://qrcodesdk.dev/reference/payloads/), such as
`wifiPayload()`. In React Native 0.79, their `url` and `domain` fields throw, because it does not
fully support the `URL` API.

### Keep options stable

Components compare plain objects by value, so you can write options inline. Create center images,
shapes, symbols, and other values from a function outside the component or with `useMemo`.
Otherwise, the QR code renders again every time.

Pass a new object to change an option, instead of changing a property of the same object.

## Errors

Components throw [`QRCodeError`](https://qrcodesdk.dev/reference/errors/) for invalid payloads and options. Place an
error boundary above the component to catch them, or [validate
payloads](https://qrcodesdk.dev/reference/errors/#validate-before-rendering) from users first.

## Documentation

- [@qrcodesdk/react-native](https://qrcodesdk.dev/packages/react-native/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Add a center image](https://qrcodesdk.dev/guides/center-images/)
- [Payload helpers](https://qrcodesdk.dev/reference/payloads/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Errors](https://qrcodesdk.dev/reference/errors/)
