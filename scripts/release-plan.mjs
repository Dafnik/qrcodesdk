// @ts-check
import semver from 'semver';

import {isMinimum} from './dependency-ranges.mjs';

/**
 * Decides where a release gets an SDK dependency from.
 *
 * - An exact version uses the pending release of that dependency, if there is one.
 * - A minimum uses npm if a published version satisfies it, so the release does not wait for a
 *   pending release it does not need.
 *
 * @param {string} range Published range, such as `0.0.6` or `^1.0.0`.
 * @param {string | undefined} pendingVersion Version of the dependency in the batch.
 * @param {readonly string[]} publishedVersions Versions on npm.
 * @returns {'pending' | 'published' | undefined} `undefined` if neither satisfies the range.
 */
export function selectDependencySource(range, pendingVersion, publishedVersions) {
  const isPublished = semver.maxSatisfying([...publishedVersions], range) !== null;
  const isPending = pendingVersion !== undefined && semver.satisfies(pendingVersion, range);
  if (isMinimum(range) || pendingVersion === undefined) {
    if (isPublished) return 'published';
  }
  return isPending ? 'pending' : undefined;
}

/**
 * Groups releases into waves. Each wave waits only for releases of earlier waves.
 *
 * @template {{name: string; waitsFor: readonly string[]}} T
 * @param {readonly T[]} releases
 * @returns {T[][] | undefined} `undefined` if releases wait for each other in a cycle.
 */
export function planWaves(releases) {
  /** @type {T[][]} */
  const waves = [];
  /** @type {Set<string>} */
  const placed = new Set();
  while (placed.size < releases.length) {
    const wave = releases.filter(
      ({name, waitsFor}) => !placed.has(name) && waitsFor.every((parent) => placed.has(parent)),
    );
    if (wave.length === 0) return undefined;
    for (const {name} of wave) placed.add(name);
    waves.push(wave);
  }
  return waves;
}
