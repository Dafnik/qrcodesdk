// @ts-check
import semver from 'semver';

import {SDK_SCOPE} from './sdk-packages.mjs';

/**
 * @typedef {{
 *   specs: string[];
 *   candidates: Set<string>;
 *   minimums: Map<string, string>;
 * }} SdkSelection npm specs to install, the packages that must come from local tarballs, and the
 *   exact versions that must come from npm.
 */

/**
 * Selects which SDK packages an installed-package test takes from local tarballs and which from npm.
 *
 * @param {{
 *   adapter: string;
 *   adapterDependencies: Record<string, string>;
 *   tarballs: ReadonlyMap<string, string>;
 *   candidates?: string | undefined;
 *   published?: string | undefined;
 * }} options `adapter` and the keys of `tarballs` are package names. `adapterDependencies` come from
 *   the adapter's tarball. `candidates` lists short names, such as `core,browser`, and defaults to
 *   every package. `published` selects the `minimum` or `latest` versions of all other packages.
 * @returns {SdkSelection}
 */
export function selectSdkPackages({adapter, adapterDependencies, tarballs, candidates, published}) {
  const names = new Set(
    candidates?.split(',').map((name) => `${SDK_SCOPE}${name.trim()}`) ?? tarballs.keys(),
  );
  for (const name of names) {
    if (!tarballs.has(name)) throw new Error(`Unknown candidate package: ${name}`);
  }
  if (published !== undefined && published !== 'minimum' && published !== 'latest') {
    throw new Error(`Published versions must be "minimum" or "latest", not "${published}"`);
  }
  if (published !== undefined && names.size === tarballs.size) {
    throw new Error('Every package is a candidate, so none is taken from npm');
  }

  const specs = [...tarballs].filter(([name]) => names.has(name)).map(([, tarball]) => tarball);
  /** @type {Map<string, string>} */
  const minimums = new Map();
  if (published === 'minimum') {
    if (!names.has(adapter)) {
      throw new Error(`Only a candidate ${adapter} can be tested with its minimum versions`);
    }
    for (const name of tarballs.keys()) {
      if (names.has(name)) continue;
      const range = adapterDependencies[name];
      const minimum = range && semver.minVersion(range)?.version;
      if (!minimum) throw new Error(`${adapter} does not declare a minimum ${name}`);
      minimums.set(name, minimum);
      specs.push(`${name}@${minimum}`);
    }
  } else if (!names.has(adapter)) {
    specs.push(`${adapter}@latest`);
  }
  // npm resolves the remaining packages from the declared ranges, like in an application.
  return {specs, candidates: names, minimums};
}

/**
 * Checks that the consumer has one copy of each SDK package, from the selected source. npm installs
 * a second copy when a package does not accept the version of another one.
 *
 * @param {Record<string, {version?: string; resolved?: string}>} installed `packages` of the npm
 *   lockfile in `node_modules`.
 * @param {Iterable<string>} names
 * @param {SdkSelection} selection
 * @returns {string[]} One message for each problem.
 */
export function checkInstalledSdkPackages(installed, names, {candidates, minimums}) {
  return [...names].flatMap((name) => {
    const copies = Object.entries(installed).filter(([directory]) =>
      directory.endsWith(`node_modules/${name}`),
    );
    const [copy] = copies;
    if (!copy || copies.length > 1) {
      const found = copies.map(([directory, {version}]) => `${version} in ${directory}`);
      return [`Expected one copy of ${name}, found ${found.join(', ') || 'none'}`];
    }
    const [, {version, resolved = ''}] = copy;
    if (candidates.has(name) !== resolved.startsWith('file:')) {
      return [
        `Expected ${name} from ${candidates.has(name) ? 'its tarball' : 'npm'}, found ${resolved}`,
      ];
    }
    const minimum = minimums.get(name);
    return minimum && version !== minimum ? [`Expected ${name} ${minimum}, found ${version}`] : [];
  });
}
