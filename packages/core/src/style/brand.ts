import type {PreparedShapePath} from '../shape-path';

// The public style types are opaque brands over internal values: a shape piece is a
// `PreparedShapePath`, a module pattern is `ModulePaths`, and finder and alignment styles are
// `QRCodeStylePart` functions. Conversions are plain type casts, so they add no code to bundles.

/** Module paths by neighbor mask: left 1, right 2, top 4, bottom 8. */
export type ModulePaths = readonly (PreparedShapePath | undefined)[];
