// @ts-check
import semver from 'semver';

import {SDK_SCOPE} from './sdk-packages.mjs';

/**
 * @typedef {{
 *   name: string;
 *   version: string;
 *   dependencies?: Record<string, string>;
 *   peerDependencies?: Record<string, string>;
 * }} SdkManifest
 */

const FIRST_STABLE_VERSION = '1.0.0';

/**
 * Resolves the specifier of an SDK dependency to what pnpm publishes: the workspace version for
 * `workspace:*`, otherwise the declared version or minimum, such as `^1.0.0`.
 *
 * @param {string} specifier
 * @param {string} workspaceVersion Version of the dependency in the same commit.
 * @returns {string | undefined} `undefined` for a specifier that SDK packages do not use.
 */
export function publishedRange(specifier, workspaceVersion) {
  const range = specifier.replace(/^workspace:/u, '');
  if (range === '*') return workspaceVersion;
  return semver.valid(range) === range || isMinimum(range) ? range : undefined;
}

/**
 * Whether a published range is an explicit minimum, such as `^1.0.0`, and not an exact version.
 *
 * @param {string} range
 */
export function isMinimum(range) {
  return /^\^\d+\.\d+\.\d+$/u.test(range);
}

/**
 * Checks the SDK dependencies of a package against the policy in `specs/independent-releases.md`.
 *
 * @param {SdkManifest} manifest Manifest in the workspace.
 * @param {SdkManifest} packed Manifest in the tarball.
 * @param {ReadonlyMap<string, SdkManifest>} workspace Manifests of all SDK packages.
 * @returns {string[]} One message for each problem.
 */
export function checkSdkDependencies(manifest, packed, workspace) {
  /** @type {string[]} */
  const problems = [];
  /** @type {Map<string, string>} */
  const ranges = new Map();

  for (const field of /** @type {const} */ (['dependencies', 'peerDependencies'])) {
    for (const [name, specifier] of Object.entries(manifest[field] ?? {})) {
      if (!name.startsWith(SDK_SCOPE)) continue;
      const version = workspace.get(name)?.version;
      if (version === undefined) {
        problems.push(`${name} must be a workspace package`);
        continue;
      }
      const range = publishedRange(specifier, version);
      if (
        range === undefined ||
        (specifier !== 'workspace:*' && specifier !== `workspace:${range}`) ||
        (specifier !== 'workspace:*' && !isMinimum(range))
      ) {
        problems.push(
          `${name} must use workspace:* or a minimum such as workspace:^1.0.0, not ${specifier}`,
        );
        continue;
      }
      ranges.set(name, range);
      if (isMinimum(range)) {
        if (semver.lt(version, FIRST_STABLE_VERSION)) {
          problems.push(`${name} must use workspace:* until it reaches 1.0, not ${specifier}`);
        } else if (!semver.satisfies(version, range)) {
          problems.push(`${name} ${version} in the workspace does not satisfy ${specifier}`);
        }
      }
      if (packed[field]?.[name] !== range) {
        problems.push(`${name} must be published as ${range}, not ${packed[field]?.[name]}`);
      }
    }
  }

  for (const name of Object.keys(manifest.dependencies ?? {})) {
    const range = ranges.get(name);
    const dependency = workspace.get(name);
    if (range === undefined || !dependency) continue;
    for (const [peer, specifier] of Object.entries(dependency.peerDependencies ?? {})) {
      const own = ranges.get(peer);
      const accepted = publishedRange(specifier, workspace.get(peer)?.version ?? '');
      if (!peer.startsWith(SDK_SCOPE) || own === undefined || !accepted) continue;
      if (isMinimum(range) && !isMinimum(own)) {
        problems.push(
          `${peer} must use a minimum too, because a newer ${name} in ${range} can need a newer ${peer} than ${own}`,
        );
      } else if (
        // The peers of an older minimum are not in the workspace. push-release-tags.mjs checks them
        // on npm and in the batch, and the installed-package tests install them.
        semver.minVersion(range)?.version === dependency.version &&
        !semver.subset(own, accepted)
      ) {
        problems.push(
          `${peer} ${own} allows versions that ${name} ${dependency.version} rejects, which needs ${accepted}`,
        );
      }
    }
  }
  return problems;
}
