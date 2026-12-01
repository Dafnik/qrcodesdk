import {signal} from '@angular/core';

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {createOverrideSwitch} from './angular/override-switch.ts';

type Options = {payload: string; moduleShape?: string};

function createSwitch(initial: Options) {
  const options = signal<Options>(initial);
  const overrides = createOverrideSwitch(
    () => options().moduleShape !== undefined,
    () => options.update((current) => ({...current, moduleShape: undefined})),
  );
  return {options, overrides};
}

test('an enabled override survives edits to other options before a value is chosen', () => {
  const {options, overrides} = createSwitch({payload: 'A'});
  assert.equal(overrides.checked(), false);

  overrides.set(true);
  options.update((current) => ({...current, payload: 'B'}));
  assert.equal(overrides.checked(), true);

  options.update((current) => ({...current, moduleShape: 'circle'}));
  options.update((current) => ({...current, payload: 'C'}));
  assert.equal(overrides.checked(), true);
});

test('follows options set elsewhere and clears them when turned off', () => {
  const {options, overrides} = createSwitch({payload: 'A'});

  options.set({payload: 'A', moduleShape: 'rounded'});
  assert.equal(overrides.checked(), true);

  overrides.set(false);
  assert.equal(options().moduleShape, undefined);
  assert.equal(overrides.checked(), false);

  options.set({payload: 'A', moduleShape: 'circle'});
  assert.equal(overrides.checked(), true);
  options.set({payload: 'A'});
  assert.equal(overrides.checked(), false);
});
