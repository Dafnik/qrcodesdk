# Shared component options package

## Scope

Create a private workspace package named `@repo/component-options` for the
[component options splitter](../packages/core/src/component-options.ts). Move its implementation
and existing unit tests into that package. Angular, React, React Native, Solid, Svelte, and Vue
use the splitter to separate matrix options from renderer options and avoid redundant work on
rerender. Each adapter ships the shared code inside its own artifact.

## Requirements

- Preserve the splitter's option and return types, structural comparison for plain objects
  and arrays, and identity comparison for functions and opaque values. Preserve detection of
  in-place mutations and the reads that let fine-grained reactivity track option changes.
- Keep the package private and connect it to the adapters at build time. Use each adapter's
  existing build and package pipeline to include the helper. Exporting the helper from published
  Core becomes unnecessary once all workspace consumers migrate.
- Complete the migration before Core `1.0`. An adapter already published against Core `0.x`
  can continue to resolve its original Core version through its existing exact dependency.
- A fix to the shared source takes effect for an adapter when that adapter ships the updated code.
  Release only the affected adapters. Core, Browser, and Node do not depend on this workspace package.

The first extraction is limited to component options. Keep the styled drawing implementation
with Core's SVG renderer for now. Treat the drawing interface and any future codec split as
separate decisions under the [release policy](./independent-releases.md).

## Acceptance criteria

1. The moved tests still cover unchanged option identity, changed matrix or renderer options,
   and mutations to reactive options. Existing adapter tests continue to pass.
2. Pack all six adapters through the workspace's Turbo tasks and install the tarballs in isolated
   fixtures. Exercise Angular's library build, Svelte's packaging path, and the other adapters'
   normal build paths.
3. Packed manifests have no runtime or peer dependency on `@repo/component-options`. Packed
   JavaScript and declaration files resolve every reference to the helper within the tarball.
4. No migrated adapter imports the splitter from `@qrcodesdk/core/internal`. A Vue-only fix can
   release Vue while React keeps the splitter implementation already shipped in its own artifact.
