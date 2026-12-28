# Independent releases for QRCodeSDK

## Release policy

Publish Core as a stable `1.x` package once its contract is ready. Browser, Node, the framework
adapters, and the CLI keep independent versions. A package can reach `1.0` once its own contract is
ready and its required QRCodeSDK dependencies and peers have compatible stable releases. Adapters
can reach framework parity through successive independent releases. See the
[project terminology](../CONTEXT.md).

From `1.0` on, compatible [ranges](#dependency-ranges) make each package independent:

- A Vue-only fix or an Angular-only framework upgrade ships in the affected adapter.
- A compatible Browser fix ships in Browser. Existing adapters can pick up the fix on a lockfile
  refresh.
- A compatible Core fix ships in Core. Existing dependents can pick up the fix within their
  published ranges.
- React can raise its Core minimum to `1.3.0` when it starts using a feature added in that
  release. Vue can continue to support Core `1.0.0`.

## The path to 1.0

`1.0` means the public contract is right and can be kept, not that every feature exists. No new
features are required and there is no fixed date. Core goes first, because a package needs stable
versions of its SDK dependencies. Dependents move to compatible [ranges](#dependency-ranges)
afterwards.

## Generated artifacts

Stable releases preserve documented API and output behavior within a major version. Generated
matrix modules, markup, and encoded bytes can change within those guarantees.

- A patch can change an artifact to fix a bug. Describe the affected output in the changelog and
  cover the corrected case with a regression test.
- Use a minor release for a deliberate change to valid output that preserves documented behavior,
  such as changing how equally scored masks are selected when the tie-break is unspecified.
- Use a major release for a breaking change to documented behavior, such as changing the
  documented default quiet zone.

Applications that require exact artifacts should lock the resolved SDK dependency graph and keep
output fixtures.

## Dependency ranges

Ranges come with `1.0`, not before. npm reads `^0.0.6` as exactly `0.0.6`, and any `0.x` release may
break its dependents. See [ADR 0053](../docs/adr/0053-pin-sdk-packages-until-1-0.md).

| Version of the dependency                     | Specifier                                       | Published as             |
| --------------------------------------------- | ----------------------------------------------- | ------------------------ |
| Below `1.0`                                   | `workspace:*`                                   | The exact version        |
| `1.0` or later                                | An explicit minimum, such as `workspace:^1.0.0` | The same range, `^1.0.0` |
| `1.0` or later, before the dependent migrates | `workspace:*`                                   | The exact version        |

- The minimum is the oldest version the dependent supports. It stays `^1.0.0` when the workspace has
  a newer compatible version.
- Only a human raises a minimum, when the dependent needs a newer API or fix. Changesets never
  raises one that still fits.
- A package's ranges must fit the peer ranges of its dependencies. An adapter therefore migrates its
  Core dependency after Browser does, and its Browser dependency after its Core dependency.
- A new major version of a peer dependency is a breaking change of the package that declares it.
- The web adapters carry Core and Browser as regular dependencies. React Native carries Core. The
  CLI carries Core and Node. Browser and Node declare Core as a peer for their standalone renderer
  APIs. The [framework installation spec](./framework-installation.md) defines the application
  install path.
- Packages keep independent Changesets groups and release tags.

[DEVELOPMENT.md](../DEVELOPMENT.md#moving-a-dependency-to-a-range) has the steps for moving a
dependency to a range.

## Core compatibility

Core `1.x` maintains its supported consumer API and the interfaces that published SDK packages
import. A `ɵ` prefix identifies an export intended for SDK packages. Those packages still rely on
the export's types and behavior for the duration of their supported Core range. Add a replacement
alongside the existing helper when evolving an interface during `1.x`. An adapter can adopt the
replacement and raise its Core floor in its own release.

The geometry of a drawing layer is private to Core and may change during `1.x`. The published types
show only the layer's color, and renderer packages pass the layer back to Core.

An older Browser, Node, or React Native package can be installed next to a newer Core. When Core adds
a style feature that a renderer package must draw itself, such as gradients, Core must throw a
`QRCodeError` if the installed renderer package has not declared support for it. Core must never
ignore the feature silently.

Keep the renderer contract focused on what Browser, Node, and React Native need from Core.
GIF and JPEG options appear in the public declarations of other packages, so they are consumer-facing
types. Core's main entry exports them as `QRCodeGIFOutputOptions` and `QRCodeJPEGOutputOptions`.
Framework-only option handling is not part of this contract. It lives in a [private shared package](./shared-component-options.md).

## Release verification

- The [artifact verifier](../packages/core-testing/scripts/verify-package-artifact.mjs) checks the
  roles, specifiers, and published ranges of SDK dependencies, and that they fit together. It runs in
  the `test` task of every package.
- The [tag-push script](../scripts/push-release-tags.mjs) checks every published range against npm
  and the pending releases. It waits for a pending release only if no published version satisfies the
  range. An exact pin always waits for the pending release of its dependency. The
  script refuses a package whose ranges do not fit the peer ranges of the lowest dependency version
  it allows.
- [Simulated releases](../scripts) cover versioning with Changesets and installing with npm. They run
  in the `test:scripts` task, without network access.
- The [installed-package tests](../packages/browser/runtime/README.md#published-versions) can test a
  new adapter with its declared minimum versions and with the latest compatible versions, and a
  candidate Core or Browser with published dependents. They check that npm installs one copy of each
  package. There is nothing to run them on before `1.0`.
