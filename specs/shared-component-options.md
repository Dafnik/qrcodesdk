# Shared component options package

## Scope

The private workspace package `@repo/component-options` holds the
[component options splitter](../packages/component-options/src/component-options.ts) and its unit
tests. Angular, React, React Native, Solid, Svelte, and Vue use the splitter to separate matrix
options from renderer options and avoid redundant work on rerender. Each adapter ships the shared
code inside its own artifact.

## Requirements

- Preserve the splitter's option and return types, structural comparison for plain objects
  and arrays, and identity comparison for functions and opaque values. Preserve detection of
  in-place mutations and the reads that let fine-grained reactivity track option changes.
- Keep the package private and connect it to the adapters at build time, as a development
  dependency. Core does not export the helper. An adapter already published against a Core `0.x`
  that did can continue to resolve that version through its exact dependency.
- React, React Native, and Vue bundle the helper with `vp pack`. The Angular, Solid, and Svelte
  builds do not bundle workspace packages. Their `postbuild` scripts run
  [`copy-into-dist.mjs`](../packages/component-options/scripts/copy-into-dist.mjs), which copies the
  built helper next to the adapter's modules and makes their imports relative.
- No SDK package publishes an `@repo/` package as a runtime, peer, or optional dependency, or refers
  to one in its modules, components, or declaration files. The
  [artifact verifier](../packages/core-testing/scripts/verify-package-artifact.mjs) checks this.
- A fix to the shared source takes effect for an adapter when that adapter ships the updated code.
  Release only the affected adapters. Core, Browser, and Node do not depend on this workspace package.

The package does not hold the public option types, such as `QRCodeSVGOptions`. The Angular, Solid,
and Svelte builds copy only its JavaScript, so their declaration files could not refer to it. Each
adapter [defines them itself](./framework-adapters.md#component-api).

The package is limited to component options. Keep the styled drawing implementation with Core's SVG
renderer for now. Treat the drawing interface and any future codec split as
separate decisions under the [release policy](./independent-releases.md).

## Acceptance criteria

1. The tests cover unchanged option identity, changed matrix or renderer options, and mutations to
   reactive options. The adapter tests pass.
2. Pack all six adapters through the workspace's Turbo tasks and install the tarballs in isolated
   fixtures. Exercise Angular's library build, Svelte's packaging path, and the other adapters'
   normal build paths.
3. Packed manifests have no runtime or peer dependency on `@repo/component-options`. Packed
   JavaScript and declaration files resolve every reference to the helper within the tarball.
4. No adapter imports the splitter from `@qrcodesdk/core/internal`. A Vue-only fix can
   release Vue while React keeps the splitter implementation already shipped in its own artifact.
