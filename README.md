<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# QRCodeSDK

Build QR codes with a single TypeScript-first API, then render them in the format your app needs.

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

Render a scalable SVG string with the runtime-neutral Core package:

```ts
import {QRCodeSVGRenderer, qrcode} from '@qrcodesdk/core';

const svg = qrcode('https://qrcodesdk.dev').render(QRCodeSVGRenderer());
```

SVG is the recommended default for most user-facing QR codes. It stays sharp at any size and works
in browsers, servers, and static assets. See the [SVG renderer reference](https://qrcodesdk.dev/reference/renderers/svg/)
for its options and return value.

## Choose by runtime and output

| Where will it run?               | Output you need                                         | Start here                                                                |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| Any supported JavaScript runtime | SVG or terminal text strings                            | [`@qrcodesdk/core`](https://qrcodesdk.dev/packages/core/)                 |
| Browser DOM                      | Canvas, PNG/WebP/GIF/JPEG Image element, or download    | [`@qrcodesdk/browser`](https://qrcodesdk.dev/packages/browser/)           |
| Node.js-compatible runtime       | PNG, WebP, GIF, or JPEG `Buffer` for files or responses | [`@qrcodesdk/node`](https://qrcodesdk.dev/packages/node/)                 |
| Angular                          | SVG, PNG, WebP, GIF, JPEG, or Canvas component          | [`@qrcodesdk/angular`](https://qrcodesdk.dev/packages/angular/)           |
| React or Next.js                 | SVG, PNG, WebP, GIF, JPEG, or Canvas component          | [`@qrcodesdk/react`](https://qrcodesdk.dev/packages/react/)               |
| React Native or Expo             | SVG, PNG, WebP, GIF, or JPEG component                  | [`@qrcodesdk/react-native`](https://qrcodesdk.dev/packages/react-native/) |
| SolidJS                          | SVG, PNG, WebP, GIF, JPEG, or Canvas component          | [`@qrcodesdk/solid`](https://qrcodesdk.dev/packages/solid/)               |
| Svelte                           | SVG, PNG, WebP, GIF, JPEG, or Canvas component          | [`@qrcodesdk/svelte`](https://qrcodesdk.dev/packages/svelte/)             |
| Vue                              | SVG, PNG, WebP, GIF, JPEG, or Canvas component          | [`@qrcodesdk/vue`](https://qrcodesdk.dev/packages/vue/)                   |
| Terminal, shell script, or CI    | Terminal text, or SVG, PNG, WebP, GIF, or JPEG file     | [`@qrcodesdk/cli`](https://qrcodesdk.dev/packages/cli/)                   |

See [Choose your setup](https://qrcodesdk.dev/getting-started/choose-your-setup/) for the matching install command, or compare
every built-in return type in [Renderer outputs](https://qrcodesdk.dev/reference/renderers/).

## Next step

Try the [Playground](https://qrcodesdk.dev/playground/) to explore appearance visually, or follow
[Customize appearance](https://qrcodesdk.dev/guides/customize/) to style the SVG you just rendered.
