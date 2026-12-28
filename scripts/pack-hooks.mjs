// @ts-check
/**
 * pnpm hooks for packing SDK packages. They are passed to `pnpm pack` instead of living in a root
 * `.pnpmfile.mjs`, because pnpm records that file in the lockfile and then rejects lock files
 * written by tools that ignore it.
 */
export const hooks = {
  /**
   * Private workspace packages are not on npm, so published manifests must not name them.
   *
   * @param {{devDependencies?: Record<string, string>}} manifest
   */
  beforePacking(manifest) {
    for (const name of Object.keys(manifest.devDependencies ?? {})) {
      if (name.startsWith('@repo/')) delete manifest.devDependencies?.[name];
    }
    return manifest;
  },
};
