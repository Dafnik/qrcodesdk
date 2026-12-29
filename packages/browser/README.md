<!-- Generated from apps/docs/src/content/docs/packages/browser.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/browser

[![Open @qrcodesdk/browser on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/browser?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/browser) ![@qrcodesdk/browser version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/browser?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/browser install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/browser?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/browser download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/browser?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/browser source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/browser?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/browser)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground)**

`@qrcodesdk/browser` creates Image and Canvas elements and downloads files in the browser.

## Install

```sh
npm install @qrcodesdk/core @qrcodesdk/browser
```

```sh
pnpm add @qrcodesdk/core @qrcodesdk/browser
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/core @qrcodesdk/browser
```

**bun**

```sh
bun add @qrcodesdk/core @qrcodesdk/browser
```

**yarn**

```sh
yarn add @qrcodesdk/core @qrcodesdk/browser
```

</details>

## Quick start

```ts
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const image = qrcode('https://qrcodesdk.dev').render(
  QRCodePNGImageRenderer({
    accessibility: {alt: 'QR code: scan to open qrcodesdk.dev'},
  }),
);

document.body.append(image);
```

The result is an `<img>` element. See [Render QR codes in the browser](https://qrcodesdk.dev/guides/browser-usage/) to
size, label, and replace it.

## Entry points

| Entry point                   | Exports                                                       | Reference                                                                 |
| ----------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `@qrcodesdk/browser/png`      | `QRCodePNGImageRenderer`                                      | [Image elements](https://qrcodesdk.dev/reference/renderers/image/)        |
| `@qrcodesdk/browser/webp`     | `QRCodeWebPImageRenderer`                                     | [Image elements](https://qrcodesdk.dev/reference/renderers/image/)        |
| `@qrcodesdk/browser/gif`      | `QRCodeGIFImageRenderer`                                      | [Image elements](https://qrcodesdk.dev/reference/renderers/image/)        |
| `@qrcodesdk/browser/jpeg`     | `QRCodeJPEGImageRenderer`                                     | [Image elements](https://qrcodesdk.dev/reference/renderers/image/)        |
| `@qrcodesdk/browser/canvas`   | `QRCodeCanvasRenderer` and `canvasCenterImage()`              | [Canvas element](https://qrcodesdk.dev/reference/renderers/canvas/)       |
| `@qrcodesdk/browser/download` | `QRCodeDownloadImageRenderer` and `QRCodeDownloadSVGRenderer` | [Downloads](https://qrcodesdk.dev/reference/renderers/browser-downloads/) |

`@qrcodesdk/browser` exports all of them. The separate entry points keep your code small when you do
not use a bundler with tree shaking.

## Runtime requirements

The renderers need the DOM. In a server-rendered app, create them after hydration, or use the
[SVG renderer](https://qrcodesdk.dev/reference/renderers/svg/) from Core.

## Documentation

- [@qrcodesdk/browser](https://qrcodesdk.dev/packages/browser/)
- [Render QR codes in the browser](https://qrcodesdk.dev/guides/browser-usage/)
- [Image element renderers](https://qrcodesdk.dev/reference/renderers/image/)
- [Canvas element renderer](https://qrcodesdk.dev/reference/renderers/canvas/)
- [Browser download renderers](https://qrcodesdk.dev/reference/renderers/browser-downloads/)
- [Download or save a QR code as SVG, PNG, WebP, GIF, or JPEG](https://qrcodesdk.dev/guides/download-or-save/)
