---
title: Troubleshooting
description: Fix payloads that do not fit, invalid input, unreadable output, missing center images, tainted canvases, failed image loads, downloads, terminal output, CommonJS imports, and CLI failures.
docType: guide

related:
  - ../reference/errors.md
  - ./center-images.md
  - ./customize.md
  - ../packages/cli.mdx
---

Most failures throw a `QRCodeError` with a `code`. The [errors reference](/reference/errors/) explains
every code.

| Symptom                                | Go to                                                                 |
| -------------------------------------- | --------------------------------------------------------------------- |
| The QR code doesn't scan               | [The QR code does not scan](#the-qr-code-does-not-scan)               |
| `PAYLOAD_TOO_LARGE`                    | [The payload does not fit](#the-payload-does-not-fit)                 |
| `INVALID_PAYLOAD`                      | [The payload is rejected](#the-payload-is-rejected)                   |
| `INVALID_PAYLOAD` while data loads     | [The payload is missing](#the-payload-is-missing)                     |
| `INVALID_OPTIONS`                      | [An option is rejected](#an-option-is-rejected)                       |
| `INVALID_OPTIONS` for `centerImage`    | [The center image is rejected](#the-center-image-is-rejected)         |
| `RENDER_FAILED` with a `SecurityError` | [The canvas is tainted](#the-canvas-is-tainted)                       |
| `QR code image rendering failed`       | [An Image element fails to render](#an-image-element-fails-to-render) |
| `image.decode()` rejects               | [The center image fails to load](#the-center-image-fails-to-load)     |
| Clicking download does nothing         | [A download does nothing](#a-download-does-nothing)                   |
| Terminal output is huge or wraps       | [Terminal text is too large](#terminal-text-is-too-large)             |
| Terminal output doesn't scan           | [A terminal QR code does not scan](#a-terminal-qr-code-does-not-scan) |
| `ERR_REQUIRE_ESM`                      | [`ERR_REQUIRE_ESM` in CommonJS](#err_require_esm-in-commonjs)         |
| `qrc` prints `Error:`                  | [CLI commands fail](#cli-commands-fail)                               |

## The QR code does not scan

A code can be valid and still be hard to scan. Try these:

- Restore the quiet zone, the light border around the code.
- Increase contrast and module size.
- Remove the center image or make it smaller.
- Use simpler shapes.
- Shorten the payload, so the code has fewer and larger modules.

See [Scan reliability](/guides/customize/#scan-reliability).

## The payload does not fit

**Cause:** The payload does not fit the largest version, or the version you pinned. The largest version
holds 2,953 bytes at error correction level `L`, and 1,273 bytes at level `H`.

**Fix:** Try these in order:

1. Remove a pinned `version`, so the builder can choose a larger one.
2. Shorten the payload. For URLs, drop tracking parameters or use a shorter path.
3. Lower the error correction level, unless a center image covers modules.
4. Enable [mixed-mode segmentation](/reference/builder/#mixed-mode-optimization) for text
   that mixes digits, uppercase letters, and other characters.
5. [Split the payload](/guides/structured-append/) if you control the scanning application.

## The payload is rejected

| Cause                                                                                          | Fix                                                                                                            |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A concrete `mode`, such as `'numeric'`, doesn't accept the whole payload                       | Remove `mode`, or use `'auto'`                                                                                 |
| A numeric payload is negative, fractional, or above `Number.MAX_SAFE_INTEGER`                  | Pass it as a string. Do the same for identifiers with leading zeroes                                           |
| The payload is `undefined`, `null`, or another value that isn't a string or number             | See [The payload is missing](#the-payload-is-missing)                                                          |
| The text was cut in the middle of an emoji or another surrogate pair                           | Shorten text by code points, such as with `Array.from(text)`, not with `slice()`                               |
| A custom segmenter returns segments that don't join to the original payload                    | Fix the segmenter                                                                                              |
| `mode: 'kanji'` gets ASCII, half-width katakana, emoji, or another character outside Shift JIS | Use auto mode with `automaticSegmenter` and `kanji`, which puts those characters in other segments             |
| A payload helper such as `wifiPayload()` rejects a field                                       | Fix the field named in `details.field`. Text fields, including email and SMS `body`, can't contain line breaks |

## The payload is missing

**Cause:** The builder or component received `undefined`, `null`, or another value that is neither a
string nor a number. Usually the data has not loaded yet, or a JSON field is missing.

**Fix:** Show a placeholder until the payload exists. Check it with the
[`isQRCodePayload()` guard](/reference/errors/#payloads-from-untyped-sources), which you copy into your
project. In Angular, also assign it to a class field so the template can call it.

```tsx
// React
const url = data?.url;
return isQRCodePayload(url) ? <QRCodeSVG payload={url} /> : <p>Loading</p>;
```

```tsx
// Solid
<Show when={isQRCodePayload(url())} fallback={<p>Loading</p>}>
  <QRCodeSVG payload={url() as QRCodePayload} />
</Show>
```

```vue
<!-- Vue -->
<QRCodeSVG v-if="isQRCodePayload(url)" :payload="url" />
<p v-else>Loading</p>
```

```svelte
<!-- Svelte -->
{#if isQRCodePayload(url)}
  <QRCodeSVG payload={url} />
{:else}
  <p>Loading</p>
{/if}
```

```angular-html
<!-- Angular -->
@let payload = url();
@if (isQRCodePayload(payload)) {
  <qrcode-svg [payload]="payload" />
} @else {
  <p>Loading</p>
}
```

## An option is rejected

**Cause:** An option has a value that isn't accepted. TypeScript catches most of these, but values from
forms, query strings, or JSON only fail at runtime.

**Fix:** The error message names the option and the values it accepts. Convert strings first:
`'false'` is not a boolean, and `'4'` is not an integer.

## The center image is rejected

**Cause:** The center image comes from another package, or another copy of the package, than the
renderer.

**Fix:**

1. Import the factory from the same package as the renderer or component. With a framework, that is
   the framework package.
2. List installed copies with `npm ls @qrcodesdk/core @qrcodesdk/browser` or
   `pnpm why @qrcodesdk/core`. If more than one version appears, install your direct
   `@qrcodesdk/core` or `@qrcodesdk/browser` dependency at the version your framework package uses.
   Then reinstall, so the package manager keeps a single copy.
3. Pass the original value. Object spread, `JSON.parse(JSON.stringify())`, and `structuredClone()`
   create a new value that renderers don't recognize.

## The canvas is tainted

**Cause:** A center image from another origin tainted the Canvas, so the browser does not let the
page read its pixels.

**Fix:** Serve the image from your own origin, or serve it with an `Access-Control-Allow-Origin`
header and request it with CORS. Set `crossOrigin` before `src`:

```ts
const image = new Image();
image.crossOrigin = 'anonymous';
image.src = 'https://cdn.example.com/logo.png';
await image.decode();
```

## An Image element fails to render

**Cause:** The browser could not draw or encode the image, for example because it is too large.

**Fix:** Log `error.cause` to see the browser's error. For large output, reduce `moduleSize`. The
[image reference](/reference/renderers/image/#constraints) lists the size limits.

## The center image fails to load

**Symptom:** `image.decode()` rejects because the image cannot be fetched or decoded.

**Fix:** Render the QR code without the image, tell the user, and offer a retry:

```html
<div id="qrcode"></div>
<p id="logo-status" role="status"></p>
<button id="logo-retry" type="button" hidden>Retry loading the logo</button>
```

```ts
import {canvasCenterImage} from '@qrcodesdk/browser';
import {QRCodePNGImageRenderer} from '@qrcodesdk/browser/png';
import {qrcode} from '@qrcodesdk/core';

const builder = qrcode('https://qrcodesdk.dev').errorCorrectionLevel('H');
const accessibility = {alt: 'QR code: scan to open qrcodesdk.dev'};
const container = document.querySelector('#qrcode');
const status = document.querySelector('#logo-status');
const retry = document.querySelector<HTMLButtonElement>('#logo-retry');

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function renderWithLogo() {
  if (!container || !status || !retry) return;
  status.textContent = 'Loading the logo.';
  retry.hidden = true;

  try {
    const logo = await loadImage('/logo.png');
    const centerImage = canvasCenterImage(logo, {size: 0.3});
    container.replaceChildren(builder.render(QRCodePNGImageRenderer({accessibility, centerImage})));
    status.textContent = '';
  } catch {
    container.replaceChildren(builder.render(QRCodePNGImageRenderer({accessibility})));
    status.textContent = 'The logo could not be loaded. The QR code works without it.';
    retry.hidden = false;
  }
}

retry?.addEventListener('click', () => void renderWithLogo());
void renderWithLogo();
```

## A download does nothing

**Cause:** `download()` and the browser download renderers click a temporary link with a `download`
attribute. Browsers and embedding apps can block or ignore that click.

**Fix:** Check each of these:

- **No user action.** Some browsers block downloads that don't follow a click or key press. Call
  `download()` directly in the click handler, not after an `await`, a timer, or on page load. Some
  browsers also ask for permission before several downloads in a row.
- **Iframe sandbox.** An iframe with a `sandbox` attribute needs `allow-downloads` in it.
  Embedded previews and some site builders omit it. Open the page in a top-level tab to confirm.
- **In-app browsers.** Browsers inside some social and messaging apps on iOS and Android ignore
  `download`, or open the image instead of saving it. Also show the code as an Image element, so
  users can save it with a long press. Or offer to open the page in the system browser.
- **Rendering failed.** `download()` throws `QRCodeError` like any render, for example
  `RENDER_FAILED` for a tainted Canvas. Wrap the call in `try`/`catch` and check the console.

## Terminal text is too large

**Cause:** `QRCodeTextRenderer` uses the same default size as the image renderers, five cells per
module.

**Fix:** Use one cell per module and a smaller quiet zone:

```ts
import {QRCodeTextRenderer, qrcode} from '@qrcodesdk/core';

const text = qrcode('https://qrcodesdk.dev').render(
  QRCodeTextRenderer({style: {moduleSize: 1, quietZone: 2}}),
);
```

## A terminal QR code does not scan

**Cause:** Without ANSI colors, dark modules print as `█` in the terminal's text color, and light
modules as spaces on the terminal's background. On a dark theme, that gives an inverted code, which
many scanners reject.

**Fix:**

- **In code:** pass `ansi: true` to `QRCodeTextRenderer`. Dark modules become black and light
  modules white on every theme. If the font shows gaps between block glyphs, use
  `ansi: {mode: 'background'}`.
- **With the CLI:** keep ANSI enabled. `qrc` turns it off when standard output is not a terminal or
  `NO_COLOR` is set. Pass `--ansi blocks` or `--ansi background` to force it on.
- **Either way:** keep the quiet zone. With `quietZone: 0`, the terminal background touches the
  code.

## `ERR_REQUIRE_ESM` in CommonJS

**Cause:** QRCodeSDK packages are ES modules only, and Node.js before 22.12 cannot `require()` them.

**Fix:** Upgrade Node.js, or load the package with a dynamic `import()`. See
[Module format](/getting-started/choose-your-setup/#module-format).

## CLI commands fail

| Message or symptom                                  | Fix                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `Unknown option` for a payload that starts with `-` | End the command with `-- "-42"` after all options, or pass `--payload "-42"` |
| `Expected at most one payload argument`             | Quote a payload that contains spaces, and move every option in front of `--` |
| `Missing QR payload` in a pipeline or CI job        | Pass the payload as an argument; `qrc` does not read standard input          |
| `ENOENT` when writing a file                        | Create the parent directory first, for example with `mkdir -p`               |
| A tiny PNG, WebP, GIF, or JPEG file                 | Pass `--module-size 8 --quiet-zone 4`; the CLI defaults to `1` and `2`       |

## Report a problem

Search the [GitHub issues](https://github.com/Dafnik/qrcodesdk/issues), or open a new one with the error
code, package versions, and a minimal reproduction. `error.details` can contain your payload, so remove
passwords and personal data before you post it.
