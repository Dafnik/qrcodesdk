<!-- Generated from apps/docs/src/content/docs/packages/cli.mdx. Run `pnpm turbo run generate-readmes --filter=docs` to update. -->

<div align="center"><img src="https://qrcodesdk.dev/favicon.svg" alt="QRCodeSDK logo" width="240"></div>

# @qrcodesdk/cli

[![Open @qrcodesdk/cli on npmx.dev](https://npmx.dev/api/registry/badge/name/@qrcodesdk/cli?color=24272c&style=shieldsio)](https://npmx.dev/@qrcodesdk/cli) ![@qrcodesdk/cli version](https://npmx.dev/api/registry/badge/version/@qrcodesdk/cli?color=24272c&label=version&style=shieldsio) ![@qrcodesdk/cli install size](https://npmx.dev/api/registry/badge/size/@qrcodesdk/cli?color=24272c&label=install%20size&style=shieldsio) ![@qrcodesdk/cli download/mo](https://npmx.dev/api/registry/badge/downloads-month/@qrcodesdk/cli?color=24272c&label=download%2Fmo&style=shieldsio) [![@qrcodesdk/cli source code](https://npmx.dev/api/registry/badge/name/@qrcodesdk/cli?color=24272c&label=source%20code&value=GitHub%20%E2%86%97&style=shieldsio)](https://github.com/Dafnik/qrcodesdk/tree/main/packages/cli)

**[Documentation](https://qrcodesdk.dev) | [Live Demo](https://qrcodesdk.dev/playground)**

`@qrcodesdk/cli` generates QR codes from a terminal, shell script, or CI job. The `qrc` command
prints compact UTF-8 terminal text or writes SVG, PNG, WebP, GIF, and JPEG files.

Build a command and preview it in the [CLI playground](https://qrcodesdk.dev/playground/?package=cli).

## Install

The CLI needs Node.js 22.12.0 or newer. Install it globally to use `qrc` anywhere:

```sh
npm install -g @qrcodesdk/cli
```

```sh
pnpm add -g @qrcodesdk/cli
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp install -g @qrcodesdk/cli
```

**bun**

```sh
bun add -g @qrcodesdk/cli
```

</details>

Yarn 2 and newer have no global install. Use one of the next two ways instead.

Or add it to a project and run it from there:

```sh
npm install -D @qrcodesdk/cli
```

```sh
pnpm add -D @qrcodesdk/cli
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp add -D @qrcodesdk/cli
```

**bun**

```sh
bun add -D @qrcodesdk/cli
```

**yarn**

```sh
yarn add -D @qrcodesdk/cli
```

</details>

```sh
npx qrc "https://qrcodesdk.dev"
```

```sh
pnpm exec qrc "https://qrcodesdk.dev"
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp exec qrc "https://qrcodesdk.dev"
```

**bun**

```sh
bunx qrc "https://qrcodesdk.dev"
```

**yarn**

```sh
yarn qrc "https://qrcodesdk.dev"
```

</details>

Or run it without installing:

```sh
npx @qrcodesdk/cli "https://qrcodesdk.dev"
```

```sh
pnpm dlx @qrcodesdk/cli "https://qrcodesdk.dev"
```

<details>
<summary>Other package managers</summary>

**vp**

```sh
vp dlx @qrcodesdk/cli "https://qrcodesdk.dev"
```

**bun**

```sh
bunx @qrcodesdk/cli "https://qrcodesdk.dev"
```

**yarn**

```sh
yarn dlx @qrcodesdk/cli "https://qrcodesdk.dev"
```

</details>

## Print terminal text

Without `--output`, `qrc` prints the code to the terminal:

```sh
qrc "https://qrcodesdk.dev"
```

Use the `full` layout for a larger code:

```sh
qrc "https://qrcodesdk.dev" --layout full
```

### ANSI colors

`--ansi` controls color output:

| Mode         | Output                                         |
| ------------ | ---------------------------------------------- |
| `blocks`     | UTF-8 block glyphs with ANSI colors            |
| `background` | ANSI-colored spaces, without block glyphs      |
| `off`        | Block glyphs in the text color of the terminal |

The default is `blocks`, or `off` when the output is redirected or `NO_COLOR` is set. On a dark
theme, a code without colors looks inverted, and many scanners reject it. Pass `--ansi blocks` to
keep the colors.

## Micro QR and rMQR codes

`--symbol` selects the symbol type:

```sh
qrc "12345" --symbol micro
qrc "HELLO" --symbol micro --version M4 --mask 2 --output micro.png
qrc "HELLO" --symbol rmqr --version R7 --error-correction H
```

| Symbol  | `--version`                                                                  | `--mask`    | Error correction   |
| ------- | ---------------------------------------------------------------------------- | ----------- | ------------------ |
| `qr`    | `1` to `40`                                                                  | `0` to `7`  | L, M, Q, H         |
| `micro` | `M1` to `M4`                                                                 | `0` to `3`  | L or M; Q needs M4 |
| `rmqr`  | Exact size such as `R7x43`, or height `R7`, `R9`, `R11`, `R13`, `R15`, `R17` | Unsupported | M or H             |

`--eci` and `--optimize-segments` work only with standard QR codes.

See [Micro QR codes](https://qrcodesdk.dev/guides/micro-qr-codes/) and [rMQR codes](https://qrcodesdk.dev/guides/rmqr-codes/) for capacity
and scanner compatibility.

## CLI defaults differ from the library

|             | CLI | Library renderers |
| ----------- | --- | ----------------- |
| Module size | `1` | `5`               |
| Quiet zone  | `2` | `4`               |

The small defaults fit a terminal, but give tiny image files. For files, pass
`--module-size 8 --quiet-zone 4`, as in the examples below.

## Write image files

Pass `--output`. The file extension selects the format:

```sh
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output qrcode.svg
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output qrcode.png
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output qrcode.webp
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output qrcode.gif
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output qrcode.jpg --quality 85
```

For any other extension, set the format with `--format`:

```sh
qrc "https://qrcodesdk.dev" --format webp --module-size 8 --quiet-zone 4 --output qrcode.image
```

`qrc` overwrites existing files, but does not create missing directories. See [Choose a file
format](https://qrcodesdk.dev/guides/download-or-save/#choose-a-file-format) for the differences between formats.

### Style the file

```sh
qrc "https://qrcodesdk.dev" \
  --output qrcode.svg \
  --error-correction H \
  --module-size 8 \
  --quiet-zone 4 \
  --foreground '#111827' \
  --background '#ffffff' \
  --aria-label 'Scan to open qrcodesdk.dev'
```

See [Customize appearance](https://qrcodesdk.dev/guides/customize/) for colors and scan reliability, and the
[builder reference](https://qrcodesdk.dev/reference/builder/) for the encoding options.

## Payloads that start with a hyphen

`qrc` reads a value that starts with `-` as an option. Put the payload after `--` at the end, or use
`--payload`:

```sh
qrc --output negative.png -- "-42"
qrc --payload "-42" --output negative.png
```

## Options

| Option                                               | Description                                                                 | Default     |
| ---------------------------------------------------- | --------------------------------------------------------------------------- | :---------- |
| `[payload]`                                          | Positional QR code payload. If it starts with `-`, end with `-- <payload>`. | -           |
| `--payload <value>`                                  | QR code payload, equivalent to positional `[payload]`.                      | -           |
| `-h, --help`                                         | Print usage and every option, then exit with status 0.                      | -           |
| `-V`                                                 | Print the installed CLI package version.                                    | -           |
| `--format <text\|svg\|png\|webp\|gif\|jpeg>`         | Output format, in lowercase. Inferred from the output path.                 | `text`      |
| `-o, --output <path>`                                | Required output path for SVG, PNG, WebP, GIF, and JPEG.                     | -           |
| `--symbol <qr\|micro\|rmqr>`                         | Symbol type.                                                                | `qr`        |
| `--mode <auto\|numeric\|alphanumeric\|octet\|kanji>` | QR code mode, in lowercase. `kanji` loads the Kanji table.                  | `auto`      |
| `--error-correction <L\|M\|Q\|H>`                    | Error correction level. Lowercase letters are accepted.                     | `M`         |
| `--version <version>`                                | Pin a symbol version or rMQR height.                                        | Automatic   |
| `--mask <mask>`                                      | Pin a QR mask 0-7 or Micro mask 0-3. Unsupported for rMQR.                  | Automatic   |
| `--optimize-segments`                                | Optimize mixed-mode segments in auto mode for standard QR codes.            | off         |
| `--no-optimize-segments`                             | Use single-mode detection in auto mode.                                     | -           |
| `--kanji`                                            | Encode Shift JIS characters in Kanji mode in auto mode.                     | off         |
| `--no-kanji`                                         | Encode Japanese text as UTF-8 octets in auto mode.                          | -           |
| `--eci`                                              | Emit UTF-8 ECI assignment 26 for standard QR octet segments.                | off         |
| `--no-eci`                                           | Do not emit UTF-8 ECI assignment 26.                                        | -           |
| `--module-size <number>`                             | Module size as a positive integer.                                          | `1`         |
| `--quiet-zone <number>`                              | Quiet zone as a non-negative integer.                                       | `2`         |
| `--layout <compact\|full>`                           | Text block layout. File formats reject it.                                  | `compact`   |
| `--ansi <off\|blocks\|background>`                   | Explicit ANSI output mode. File formats reject it.                          | Environment |
| `--foreground <#rrggbb[aa]>`                         | Color of every dark module.                                                 | `#000000`   |
| `--background <#rrggbb[aa]>`                         | Color behind the code, including the quiet zone.                            | `#ffffff`   |
| `--quality <1-100>`                                  | JPEG quality. Other formats reject it.                                      | `92`        |
| `--matte <#rrggbb>`                                  | Opaque color for transparent pixels. Other formats reject it.               | `#ffffff`   |
| `--aria-label <text>`                                | SVG `aria-label` accessible name. Other formats reject it.                  | -           |
| `--title <text>`                                     | SVG child `<title>` text. Other formats reject it.                          | -           |

## Scripts and CI

In a terminal, `qrc` asks for missing values. In scripts and pipelines, it fails instead:

- Pass the payload as an argument. `qrc` does not read it from standard input.
- Every failure prints `Error: <message>` to standard error and exits with status `1`.
- An empty payload, such as `qrc "$UNSET"`, is an error.

This CI step creates the directory first:

```sh
set -eu

mkdir -p artifacts
qrc "https://qrcodesdk.dev" --module-size 8 --quiet-zone 4 --output artifacts/qrcode.png
```

See [Troubleshooting](https://qrcodesdk.dev/guides/troubleshooting/#cli-commands-fail) for common errors.

## Documentation

- [@qrcodesdk/cli](https://qrcodesdk.dev/packages/cli/)
- [Customize appearance](https://qrcodesdk.dev/guides/customize/)
- [Generate Micro QR codes](https://qrcodesdk.dev/guides/micro-qr-codes/)
- [Generate rMQR codes](https://qrcodesdk.dev/guides/rmqr-codes/)
- [Troubleshooting](https://qrcodesdk.dev/guides/troubleshooting/)
