const BADGE_COLOR = '24272c';
/**
 * Framework packages that bundlejs leaves out of the bundled size: the SDK packages' framework peer
 * dependencies, plus `rxjs`, which Angular needs.
 */
export const BUNDLE_EXTERNALS = [
  'rxjs',
  '@angular/core',
  '@angular/common',
  'react',
  'react-dom',
  'react-native',
  'react-native-svg',
  'solid-js',
  '@solidjs/web',
  'svelte',
  'vue',
];
const ENCODED_BUNDLE_EXTERNALS = BUNDLE_EXTERNALS.map((name) => `%22${name}%22`).join(',');

/**
 * @typedef {{
 *   alt: string,
 *   imageUrl: string,
 *   href?: string,
 * }} PackageBadge
 */

/** @param {string} packageName */
export function createBundleJsUrl(packageName) {
  return `https://edge.bundlejs.com?q=${packageName}&treeshake=[*]&config={%22esbuild%22:{%22external%22:[${ENCODED_BUNDLE_EXTERNALS}]}}`;
}

/**
 * @param {string} packageName
 * @param {{ bundledSize?: string }} [options]
 * @returns {PackageBadge[]}
 */
export function createPackageBadges(packageName, options = {}) {
  const packageDirectory = packageName.split('/').at(-1);

  if (!packageDirectory) {
    throw new Error('Package name must include a package directory.');
  }

  const packageBadge = {
    alt: `Open ${packageName} on npmx.dev`,
    imageUrl: createBadgeImageUrl(packageName, {endpoint: 'name'}),
    href: `https://npmx.dev/${packageName}`,
  };
  const badges = [
    createBadge(packageName, {
      label: 'version',
      endpoint: 'version',
    }),
    createBadge(packageName, {
      label: 'install size',
      endpoint: 'size',
    }),
  ];

  if (options.bundledSize !== undefined) {
    badges.push(
      createBadge(packageName, {
        label: 'bundled size',
        value: options.bundledSize,
        endpoint: 'name',
        href: createBundleJsUrl(packageName),
      }),
    );
  }

  badges.push(
    createBadge(packageName, {
      label: 'download/mo',
      endpoint: 'downloads-month',
    }),
    createBadge(packageName, {
      label: 'source code',
      value: 'GitHub ↗',
      endpoint: 'name',
      href: `https://github.com/Dafnik/qrcodesdk/tree/main/packages/${packageDirectory}`,
    }),
  );

  return [packageBadge, ...badges];
}

/**
 * @param {string} packageName
 * @param {{ label: string, value?: string, endpoint: string, href?: string }} options
 * @returns {PackageBadge}
 */
function createBadge(packageName, {label, value, endpoint, href}) {
  return {
    alt: `${packageName} ${label}`,
    imageUrl: createBadgeImageUrl(packageName, {label, value, endpoint}),
    ...(href ? {href} : {}),
  };
}

/**
 * @param {string} packageName
 * @param {{ label?: string, value?: string, endpoint: string }} options
 */
function createBadgeImageUrl(packageName, {label, value, endpoint}) {
  return `https://npmx.dev/api/registry/badge/${endpoint}/${packageName}?color=${BADGE_COLOR}${label ? `&label=${encodeURIComponent(label)}` : ''}${value ? `&value=${encodeURIComponent(value)}` : ''}&style=shieldsio`;
}
