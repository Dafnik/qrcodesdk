<!-- Generated from apps/docs/src/content/docs/packages/core.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/core

[![Open @qrcodesdk/core on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/core?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/core) ![@qrcodesdk/core version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/core?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/core install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/core?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/core download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/core?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/core source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/core?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/core)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground)**

`@qrcodesdk/core` generates QR codes as SVG strings, terminal text, or a raw matrix. It runs in
browsers, Node.js, and other modern runtimes.

## Install

```sh
npm install @qrcodesdk/core
```

```sh
pnpm add @qrcodesdk/core
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add @qrcodesdk/core
```

**bun**

```sh
bun add @qrcodesdk/core
```

**yarn**

```sh
yarn add @qrcodesdk/core
```

</details>

## Quick start

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());
```

The result is an SVG `string`. Next:

- [Style it](https://qrcodesdk.dev/guides/customize/) with colors and shapes.
- Encode contacts, Wi-Fi, and other data with [payload helpers](https://qrcodesdk.dev/reference/payloads/).
- Set the error correction level and other options on the [builder](https://qrcodesdk.dev/reference/builder/).
- Get [another output](https://qrcodesdk.dev/reference/renderers/), such as a PNG, with a different package.

## Runtime compatibility

| Runtime                         | Support policy                                          |
| ------------------------------- | ------------------------------------------------------- |
| Node.js                         | 22.0.0 or newer; tested on 22, 24, and 26               |
| Bun                             | Current stable release                                  |
| Browsers                        | Current evergreen browser families                      |
| Other runtimes and edge workers | Native ESM, ES2020, and a global `TextEncoder` required |

The package is [ES modules only](https://qrcodesdk.dev/getting-started/choose-your-setup/#module-format). TypeScript needs
`moduleResolution: 'bundler'`, `'node16'`, or `'nodenext'`.

## Entry points

| Entry point                         | Contains                                                      |
| ----------------------------------- | ------------------------------------------------------------- |
| `@qrcodesdk/core`                   | The builder, SVG and text renderers, errors, and shared types |
| `@qrcodesdk/core/matrix`            | The builder, matrix types, and module role names              |
| `@qrcodesdk/core/svg`               | The SVG renderer and `svgCenterImage()`                       |
| `@qrcodesdk/core/text`              | The terminal text renderer                                    |
| `@qrcodesdk/core/error`             | `QRCodeError` and its codes                                   |
| `@qrcodesdk/core/style`             | Shapes, `finder()`, and `alignment()`                         |
| `@qrcodesdk/core/payload`           | Payload helpers                                               |
| `@qrcodesdk/core/segmenter`         | `automaticSegmenter`                                          |
| `@qrcodesdk/core/kanji`             | The table for Kanji mode                                      |
| `@qrcodesdk/core/micro`             | `microQR()` for Micro QR codes                                |
| `@qrcodesdk/core/rmqr`              | `rMQR()` for rMQR codes                                       |
| `@qrcodesdk/core/structured-append` | `structuredAppend()` for one payload across several codes     |

## Documentation

- [@qrcodesdk/core](https://qrcodesdk.dev/packages/core/)
- [Builder and matrix](https://qrcodesdk.dev/reference/builder/)
- [Payload helpers](https://qrcodesdk.dev/reference/payloads/)
- [SVG string renderer](https://qrcodesdk.dev/reference/renderers/svg/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Custom renderers](https://qrcodesdk.dev/reference/custom-renderers/)
