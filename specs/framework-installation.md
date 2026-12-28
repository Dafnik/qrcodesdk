# Framework adapter installation

## Application contract

A framework application installs its QRCodeSDK adapter, such as `@qrcodesdk/react`. The adapter
provides its components, types, and factories through its own entry points and installs its
compatible SDK dependencies through the package manager. See
[independent releases](./independent-releases.md) for version ranges. The documented adapter setup
requires only the adapter as a direct QRCodeSDK dependency.

Use the adapter's factory when a value is passed to one of its components. React already re-exports
`canvasCenterImage()` and `svgCenterImage()`. Identity-bound values, including center images, belong
to the SDK module instance that created them. The supported path pairs each factory with the
renderer in the adapter's resolved dependency graph. Passing these values between different
installed copies is outside the compatibility contract.
[React exports](../packages/react/src/index.ts) ·
[Center-image store](../packages/core/src/center-image-store.ts)

## Server rendering

Web adapters render complete, styled SVG in the initial server response. Image and Canvas
components that depend on the browser render their output after mounting.

## React Server Components

Keep the ability to configure SVG shapes in a Next.js Server Component without a direct Core
install. Provide a server-safe adapter entry point, proposed as `@qrcodesdk/react/style`, for
helpers that produce serializable shape configuration such as `rounded()`. Its output must work
with React's existing `QRCodeSVG` component when passed across the client boundary.

Keep center-image factories and other values that cannot be serialized across that boundary in
the client component. Update the
[Next.js guide](../apps/docs/src/content/docs/packages/react.mdx#nextjs-client-boundary) to use the
adapter entry point in place of its current direct Core import and exact-version instruction.

## Acceptance criteria

- A clean Next.js application with React as its only direct QRCodeSDK dependency builds and puts
  the styled SVG in the initial response. A Server Component creates the shape through the
  adapter's server-safe entry point.
- A client component creates a center image through the adapter and renders it with the adapter's
  component. The installed-package fixture repeats this check with a compatible Browser patch
  and the same adapter tarball.
- The adapter's own public entry points resolve at runtime and in TypeScript. Documented adapter
  setup and examples use those entry points.
