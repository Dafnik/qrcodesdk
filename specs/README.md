# QRCodeSDK specs

These specs record the intended behavior and the decisions that guide changes across packages.
Use [CONTEXT.md](../CONTEXT.md) for project terminology and [DEVELOPMENT.md](../DEVELOPMENT.md)
for workspace tasks. The [package reference](../apps/docs/src/content/docs/packages/core.mdx)
and package changelogs describe what has shipped.

- [Generation contract](./generation.md) covers product scope, the unified TypeScript API,
  validation, bundle costs, and output defaults.
- [Independent releases](./independent-releases.md) covers stable versions, compatibility,
  dependency ranges, and the migration from exact pins.
- [Framework adapter installation](./framework-installation.md) covers adapter-only installs,
  server rendering, and React Server Components.
- [Shared component options](./shared-component-options.md) specifies the planned extraction of
  framework-only option handling before Core `1.0`.
