# Keep the styled drawing internal

Custom renderers receive the matrix with its module roles. They do not get the styled drawing that the
bundled renderers share. Core exposes internals only as far as separately versioned SDK packages need
them.

ADR 0038 had made the drawing a public protocol, `@qrcodesdk/core/drawing`. It was removed in 0.0.5:
the SDK packages need the drawing, but applications do not, so it does not have to be a public
contract.

## Consequences

A custom renderer that wants rounded modules has to draw them itself.
