// @ts-check
import assert from 'node:assert/strict';
import {test} from 'node:test';

import {planWaves, selectDependencySource} from './release-plan.mjs';

test('takes an exact version from the pending release, or else from npm', () => {
  assert.equal(selectDependencySource('0.0.7', '0.0.7', []), 'pending');
  assert.equal(selectDependencySource('0.0.6', undefined, ['0.0.6']), 'published');
});

test('refuses an exact version that is missing or differs from the pending release', () => {
  assert.equal(selectDependencySource('0.0.7', undefined, ['0.0.6']), undefined);
  assert.equal(selectDependencySource('0.0.6', '0.0.7', ['0.0.6']), undefined);
});

test('does not wait for a pending release when npm satisfies the minimum', () => {
  assert.equal(selectDependencySource('^1.0.0', '1.1.0', ['0.0.6', '1.0.0']), 'published');
  assert.equal(selectDependencySource('^1.0.0', undefined, ['1.0.3']), 'published');
});

test('waits for a pending release that is needed to satisfy the minimum', () => {
  assert.equal(selectDependencySource('^1.1.0', '1.1.0', ['1.0.0']), 'pending');
  assert.equal(selectDependencySource('^1.0.0', '1.0.0', []), 'pending');
});

test('refuses a minimum that neither npm nor the batch satisfies', () => {
  assert.equal(selectDependencySource('^1.1.0', undefined, ['1.0.0', '2.0.0']), undefined);
  assert.equal(selectDependencySource('^1.1.0', '1.0.1', ['1.0.0']), undefined);
  assert.equal(selectDependencySource('^1.0.0', undefined, ['1.0.0-rc.1']), undefined);
});

/** @param {Record<string, string[]>} releases */
const waves = (releases) =>
  planWaves(Object.entries(releases).map(([name, waitsFor]) => ({name, waitsFor})))?.map((wave) =>
    wave.map(({name}) => name),
  );

test('releases dependencies before the packages that wait for them', () => {
  assert.deepEqual(waves({vue: [], react: ['browser', 'core'], browser: ['core'], core: []}), [
    ['vue', 'core'],
    ['browser'],
    ['react'],
  ]);
});

test('finds releases that wait for each other', () => {
  assert.equal(waves({core: [], browser: ['node'], node: ['browser']}), undefined);
});
