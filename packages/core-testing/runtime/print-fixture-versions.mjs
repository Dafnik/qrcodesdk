// Prints the versions that have a smoke test fixture, for CI.
//
//   node print-fixture-versions.mjs <fixtures>         [{"name":"react","versions":"18 19"},...]
//   node print-fixture-versions.mjs <fixtures> <name>  18 19
import assert from 'node:assert/strict';
import process from 'node:process';

import {readFixtureVersions} from './smoke-helpers.mjs';

const [fixturesDirectory, name] = process.argv.slice(2);
assert.ok(fixturesDirectory, 'Usage: node print-fixture-versions.mjs <fixtures> [name]');

const {compare} = new Intl.Collator('en', {numeric: true});
const fixtures = [...(await readFixtureVersions(fixturesDirectory))]
  .map(([fixtureName, versions]) => ({name: fixtureName, versions: [...versions].sort(compare)}))
  .sort((a, b) => compare(a.name, b.name));

if (name === undefined) {
  const matrix = fixtures.map((fixture) => ({...fixture, versions: fixture.versions.join(' ')}));
  globalThis.console.log(JSON.stringify(matrix));
} else {
  const fixture = fixtures.find((candidate) => candidate.name === name);
  assert.ok(fixture, `No ${name} fixtures in ${fixturesDirectory}`);
  globalThis.console.log(fixture.versions.join(' '));
}
