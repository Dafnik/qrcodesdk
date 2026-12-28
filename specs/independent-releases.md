# Independent releases for QRCodeSDK

## Release policy

Publish Core as a stable `1.x` package once its contract is ready. Browser, Node, the framework
adapters, and the CLI keep independent versions. A package can reach `1.0` once its own contract is
ready and its required QRCodeSDK dependencies and peers have compatible stable releases. Adapters
can reach framework parity through successive independent releases. See the
[project terminology](../CONTEXT.md).

- A Vue-only fix or an Angular-only framework upgrade ships in the affected adapter.
- A compatible Browser fix ships in Browser. Existing adapters can pick up the fix on a lockfile
  refresh.
- A compatible Core fix ships in Core. Existing dependents can pick up the fix within their
  published ranges.
- React can raise its Core minimum to `1.3.0` when it starts using a feature added in that
  release. Vue can continue to support Core `1.0.0`.

## The path to 1.0

`1.0` means the public contract is right and can be kept, not that every feature exists. No new
features are required and there is no fixed date. These come first:

1. [Shared component options](./shared-component-options.md) move out of Core.
2. The server-safe [`@qrcodesdk/react/style`](./framework-installation.md#react-server-components)
   entry point exists.
3. SDK packages use compatible [ranges](#dependency-ranges) instead of exact pins.
4. The matrix is no longer frozen, and the runtime checks that repeat the types are gone. See
   [Known gaps](./README.md#known-gaps).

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

- Each published package declares a compatible range with the oldest version it actually supports.
  At stable major 1, use an explicit minimum such as `workspace:^1.0.0`. The packed manifest
  should declare `^1.0.0` even when the workspace has a newer compatible version.
- The web adapters carry Core and Browser as regular dependencies. React Native carries Core. The
  CLI carries Core and Node. Browser and Node declare Core as a peer for their standalone renderer
  APIs. The [framework installation spec](./framework-installation.md) defines the application
  install path.
- Raise a floor when a dependent needs a newer API or fix. Check that the selected versions
  satisfy the dependency and peer ranges together.
- Keep independent Changesets groups and per-package release tags. Migrate stable dependencies to
  compatible ranges after their contracts are ready. The current exact-pin policy remains in
  effect until the migration reaches each dependency.

## Core compatibility

Core `1.x` maintains its supported consumer API and the interfaces that published SDK packages
import. A `ɵ` prefix identifies an export intended for SDK packages. Those packages still rely on
the export's types and behavior for the duration of their supported Core range. Add a replacement
alongside the existing helper when evolving an interface during `1.x`. An adapter can adopt the
replacement and raise its Core floor in its own release.

Keep the renderer contract focused on what Browser, Node, and React Native need from Core.
GIF and JPEG options that appear in a package's public declarations are consumer-facing types and
need supported names and compatibility. The [shared package spec](./shared-component-options.md)
moves framework-only option handling out of Core before this contract is set.

## Release verification

1. Update the [artifact verifier](../packages/core-testing/scripts/verify-package-artifact.mjs) to
   check the dependency roles and ranges in the packed manifests. Verify the planned release sets
   for the scenarios above.
2. Update the [tag-push script](../scripts/push-release-tags.mjs) to check ranges against npm and
   pending releases. Wait for a dependency in the batch when it is needed to satisfy the declared
   requirement. A satisfying published version lets an adapter release on its own.
3. Use the existing [installed-package fixtures](../packages/browser/runtime/README.md) to test a
   new adapter at its declared minimum dependency versions and at the latest compatible versions.
   Also test a candidate Core or Browser release with already-published supported dependents.
   Install the tarballs in clean consumers so workspace links cannot mask missing imports or an
   incorrect minimum.
4. Update the [published release policy](../apps/docs/src/content/docs/project/release-policy.md)
   and affected package guides when the stable ranges take effect.
