# QRCodeSDK specs

The specs record what QRCodeSDK is meant to do and the rules behind it. They describe the target, not
always the current code. [Known gaps](#known-gaps) lists the difference.

| Spec                                                      | Covers                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Product scope](./product.md)                             | Why the project exists, who it is for, what is in and out                 |
| [Architecture](./architecture.md)                         | Packages, dependency direction, opt-in features, internal exports, errors |
| [Generation](./generation.md)                             | Payloads, encoding modes, symbols, the builder, validation                |
| [Styling](./styling.md)                                   | Colors, shapes, center images, scan reliability                           |
| [Output](./output.md)                                     | Renderers, image encoders, accessibility                                  |
| [Framework adapters](./framework-adapters.md)             | Component API, updates, errors, adding a framework                        |
| [Framework installation](./framework-installation.md)     | Adapter-only installs, server rendering, React Server Components          |
| [Shared component options](./shared-component-options.md) | Moving option handling out of Core                                        |
| [CLI](./cli.md)                                           | Purpose, defaults, and script behavior of `qrc`                           |
| [Testing](./testing.md)                                   | Proof each change needs, size and speed                                   |
| [Documentation](./documentation.md)                       | Where each kind of information lives                                      |
| [Independent releases](./independent-releases.md)         | Versions, compatibility, dependency ranges, the path to `1.0`             |

Use [CONTEXT.md](../CONTEXT.md) for terms, [decision records](../docs/adr) for reasons, and
[DEVELOPMENT.md](../DEVELOPMENT.md) for commands. The docs site describes options and defaults.

## Known gaps

Each gap gets its own PR, which also removes its row.

| Gap                                                                                                                                     | Spec                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| The matrix and its arrays are frozen at runtime. They should be readonly in types only.                                                 | [Generation](./generation.md#builder-and-matrix)                              |
| Core checks `mode`, `eci`, `version`, `mask`, and `errorCorrectionLevel` at runtime, although the types cover them. See the note below. | [Generation](./generation.md#validation)                                      |
| The builder checks at runtime that a payload is a string or a number, although the types cover it. See the note below.                  | [Generation](./generation.md#validation)                                      |
| The component options splitter lives in Core instead of `@repo/component-options`.                                                      | [Shared component options](./shared-component-options.md)                     |
| `@qrcodesdk/react/style` does not exist, so Next.js Server Components need a direct Core install.                                       | [Framework installation](./framework-installation.md#react-server-components) |
| SDK packages pin each other to exact versions.                                                                                          | [Independent releases](./independent-releases.md#dependency-ranges)           |
| The [builder reference](../apps/docs/src/content/docs/reference/builder.mdx) lists rMQR as unsupported, then shows how to use it.       | [Documentation](./documentation.md)                                           |

**Removing the matrix option checks:** the search for the smallest version must still end for any
number. As the code stands, `NaN` would keep it looping forever once the `version` check is gone. The
CLI validates its own flags except the rMQR version, which it leaves to `rMQR()`. The errors
reference and the troubleshooting guide describe the checks and need the same change.

**Removing the payload type check:** remove only the check for a string or number in
`packages/core/src/matrix/payload.ts`. The checks for number range, length, and unpaired surrogates
stay, because the types cannot express them. The builder reference, errors reference, and
troubleshooting guide describe the check. So do the unreleased `payload-validation-*` changesets,
which a human has to update.
