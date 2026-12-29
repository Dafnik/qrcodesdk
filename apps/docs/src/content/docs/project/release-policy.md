---
title: Version and output policy
description: How QRCodeSDK versions signal breaking changes, which runtimes and frameworks each package supports, and which generated artifacts stay stable.
docType: reference

related:
  - ../packages/core.mdx
---

## Versioning

QRCodeSDK packages follow semantic versioning. Every package is still `0.x`, so any release can
break the API or change defaults and output. Read the changelog in the sidebar before you upgrade,
and pin exact versions if you cannot absorb such changes.

### Package versions

Packages are released independently, so their version numbers can differ. While they are `0.x`, they
depend on exact versions of each other. If you install Core, Browser, or Node next to a framework
package, use the version that the [framework package
uses](/getting-started/choose-your-setup/#add-core-to-a-framework-project).

From `1.0` on, they will accept compatible ranges, such as `^1.0.0`.

## Runtime versions

| Package              | Declared runtime requirement                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `@qrcodesdk/core`    | Node.js 22.0.0 or newer; other runtimes need native ESM, ES2020, and a global `TextEncoder` |
| `@qrcodesdk/browser` | Current evergreen browsers with DOM and Canvas 2D APIs                                      |
| `@qrcodesdk/node`    | Node.js 22.0.0 or newer                                                                     |
| `@qrcodesdk/cli`     | Node.js 22.12.0 or newer                                                                    |
| Framework packages   | The [framework versions](#framework-versions) below                                         |

## Framework versions

| Framework    | Support policy                                                         | Current declared range |
| ------------ | ---------------------------------------------------------------------- | ---------------------- |
| Angular      | Every upstream-supported major                                         | 20, 21, and 22         |
| React        | Selected widely used stable majors                                     | 18 and 19              |
| React Native | Every minor from a tested minimum; CI tests the minimum and the latest | 0.79 and newer         |
| Solid        | The current major and the previous major from a tested minimum minor   | 1.9 and newer, and 2   |
| Svelte       | The current major                                                      | 5                      |
| Vue          | The current major from a tested minimum minor                          | 3.3 and newer          |

## Generated artifacts

One installed version always produces the same output for the same payload and options. Matrix
modules, SVG markup, and image bytes can change between releases. If you depend on them, pin exact
versions and keep your own fixtures.

In browsers, images can also differ slightly between browsers, because each one draws curves in its
own way.
