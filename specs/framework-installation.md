# Framework adapter installation

## Application contract

A framework application installs its QRCodeSDK adapter, such as `@qrcodesdk/react`. The adapter
provides its components, types, and factories through its own entry points and installs its
compatible SDK dependencies through the package manager. See
[independent releases](./independent-releases.md) for version ranges. The documented adapter setup
requires only the adapter as a direct QRCodeSDK dependency.

Every adapter exports `qrcode()` and `QRCodeError` from its main entry, so an application can validate
a payload and check `instanceof QRCodeError` with the same Core copy that its components use. It does
not export renderers. Rendering outside a component, custom renderers, and `qrcode()` in a React
Server Component need Core as a direct dependency.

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

The main entry of `@qrcodesdk/react` declares `'use client'`, so a Server Component can render its
components but cannot call its functions. Two entry points without that directive cover the helpers
whose results can cross the client boundary, so a Next.js application needs no direct Core install
for them:

- `@qrcodesdk/react/style` exports `rounded()`, `circle()`, `diagonal()`, and `customShape()`. They
  return serializable shapes that draw the same after crossing the boundary.
- `@qrcodesdk/react/payload` exports every payload helper. They return strings.

These entries load no client code. The main entry keeps exporting the same helpers for client
components.

`finder()`, `alignment()`, center-image factories, and other values that cannot be serialized across
that boundary belong in a client component, so the server-safe entries leave them out. The
[Next.js guide](../apps/docs/src/content/docs/packages/react.mdx#nextjs-client-boundary) shows both
sides.

## Acceptance criteria

- A clean Next.js application with React as its only direct QRCodeSDK dependency builds and puts
  the styled SVG in the initial response. A Server Component creates the shape and the payload
  through the adapter's server-safe entry points.
- A client component creates a center image through the adapter and renders it with the adapter's
  component. The installed-package fixture can repeat this check with a compatible Browser patch
  and the same adapter tarball. See
  [published versions](../packages/browser/runtime/README.md#published-versions).
- In every adapter's fixture, with the adapter as the only direct QRCodeSDK dependency, the
  re-exported `QRCodeError` matches an error from `qrcode()` and one that a component throws.
- The adapter's own public entry points resolve at runtime and in TypeScript. Documented adapter
  setup and examples use those entry points.
