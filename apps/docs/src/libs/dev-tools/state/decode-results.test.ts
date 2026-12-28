import {Injector, runInInjectionContext} from '@angular/core';

import assert from 'node:assert/strict';
import {afterEach, beforeEach, describe, test, vi} from 'vite-plus/test';

import type {DevFixture} from '../fixtures/fixture-catalog.ts';
import {DecodePool} from '../rendering/decode-pool.ts';
import {FakeDecodeWorker} from '../rendering/fake-decode-worker.ts';
import {DECODE_POOL, DecodeResults, resultKey} from './decode-results.ts';

const FIXTURES = Array.from({length: 10}, (_, index): DevFixture => ({
  id: `fixture-${index}`,
  category: 'fixtures',
  name: `Fixture ${index}`,
  payload: String(index),
  matrix: {},
}));

let workers: FakeDecodeWorker[];
let frames: FrameRequestCallback[];
let logged: () => number;

/** Uses a pool of one worker by default, so two pairs are in flight at a time. */
function createResults(prepare?: (worker: FakeDecodeWorker) => void, size = 1): DecodeResults {
  const pool = new DecodePool(size, () => {
    const worker = new FakeDecodeWorker();
    prepare?.(worker);
    workers.push(worker);
    return worker;
  });
  const injector = Injector.create({providers: [{provide: DECODE_POOL, useValue: pool}]});
  return runInInjectionContext(injector, () => new DecodeResults());
}

/** Lets settled jobs continue, then runs the scheduled animation frame. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  for (const frame of frames.splice(0)) frame(0);
}

function decodeAll(results: DecodeResults, fixtures = FIXTURES): void {
  results.decodeAll(fixtures, ['png'], ['zxing']);
}

/** Does what the effect of a mounted tile does whenever it runs. */
function mountTile(results: DecodeResults, fixture: DevFixture): void {
  if (!results.isKnown(key(fixture))) results.decode(fixture, 'png', undefined, ['zxing']);
}

function key(fixture: DevFixture): string {
  return resultKey(fixture, 'png', 'zxing');
}

/** Answers requests until the workers have none left. */
async function passAll(): Promise<void> {
  while (workers.some(({requests, terminated}) => !terminated && requests.length > 0)) {
    for (const worker of workers) if (!worker.terminated && worker.requests.length) worker.pass();
    await settle();
  }
}

function requested(): string[] {
  return workers.flatMap(({requests}) =>
    requests.map((request) => (request.kind === 'render' ? request.fixtureId : request.payload)),
  );
}

beforeEach(() => {
  workers = [];
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  logged = () => error.mock.calls.length;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('DecodeResults', () => {
  test('decodes every pair and publishes once per frame', async () => {
    const results = createResults();
    decodeAll(results);
    await settle();
    assert.deepEqual(results.bulkProgress(), {done: 0, total: 10});
    const version = results.version();

    workers[0]!.pass();
    workers[0]!.pass();
    await settle();
    assert.equal(results.version(), version + 1);
    assert.deepEqual(results.bulkProgress(), {done: 2, total: 10});

    await passAll();
    assert.equal(results.checked('zxing'), 10);
    assert.equal(results.bulkProgress(), undefined);
  });

  test('finishes after a worker crashed and retries only the failed pairs', async () => {
    const results = createResults();
    decodeAll(results);
    await settle();
    workers[0]!.fail('Crash');
    await settle();
    await passAll();

    assert.equal(results.bulkProgress(), undefined);
    assert.deepEqual(results.summary().zxing, {pass: 8, fail: 0, 'known-fail': 0, error: 2});
    assert.match(results.get(key(FIXTURES[0]!))!.message, /Crash/u);

    decodeAll(results);
    assert.deepEqual(results.bulkProgress(), {done: 0, total: 2});
    await settle();
    await passAll();
    assert.deepEqual(results.summary().zxing, {pass: 10, fail: 0, 'known-fail': 0, error: 0});
  });

  test('ends the run when workers never load and recovers on the next one', async () => {
    let blocked = true;
    const results = createResults((worker) => {
      if (blocked) setTimeout(() => worker.fail());
    });
    decodeAll(results);
    await vi.waitFor(() => assert.equal(results.bulkProgress(), undefined));
    await settle();
    assert.equal(results.unavailable(), true);
    assert.equal(results.checked('zxing'), 0);
    assert.ok(results.summary().zxing.error > 0);
    assert.equal(workers.length, 3);

    blocked = false;
    decodeAll(results);
    assert.deepEqual(results.bulkProgress(), {done: 0, total: 10});
    await settle();
    assert.equal(results.unavailable(), false);
    await passAll();
    assert.equal(results.checked('zxing'), 10);
  });

  test('lets tiles decode what a running or cancelled run has not started', async () => {
    const results = createResults();
    decodeAll(results);
    await settle();
    mountTile(results, FIXTURES[8]!);
    await settle();
    assert.deepEqual(requested(), ['fixture-0', 'fixture-1', '8']);

    results.cancelDecodeAll();
    mountTile(results, FIXTURES[9]!);
    await settle();
    assert.deepEqual(requested(), ['fixture-0', 'fixture-1', '8', '9']);
    await passAll();
    assert.equal(results.checked('zxing'), 4);
  });

  test('covers jobs still in flight when a new run follows a cancel', async () => {
    const results = createResults();
    const fixtures = FIXTURES.slice(0, 3);
    decodeAll(results, fixtures);
    await settle();
    results.cancelDecodeAll();
    assert.equal(results.bulkProgress(), undefined);

    decodeAll(results, fixtures);
    assert.deepEqual(results.bulkProgress(), {done: 0, total: 3});
    await settle();
    // The new run waits for the running jobs instead of starting them twice.
    assert.deepEqual(requested(), ['fixture-0', 'fixture-1']);
    workers[0]!.pass();
    await settle();
    assert.deepEqual(results.bulkProgress(), {done: 1, total: 3});
    await passAll();
    assert.equal(results.bulkProgress(), undefined);
    assert.equal(results.summary().zxing.pass, 3);
  });

  test('drops results and failures of a run that was reset', async () => {
    const results = createResults();
    decodeAll(results);
    await settle();
    const runId = results.runId();
    results.reset();
    assert.notEqual(results.runId(), runId);
    assert.equal(results.bulkProgress(), undefined);
    assert.equal(results.isKnown(key(FIXTURES[0]!)), false);

    decodeAll(results, FIXTURES.slice(0, 1));
    await settle();
    assert.deepEqual(requested(), ['fixture-0', 'fixture-1', 'fixture-0']);
    // The old jobs neither count nor release the job the new run started for the same pair.
    workers[0]!.respond({id: workers[0]!.requests.shift()!.id, error: 'Late failure'});
    workers[0]!.pass();
    await settle();
    assert.equal(results.checked('zxing'), 0);
    assert.equal(results.summary().zxing.error, 0);
    assert.equal(results.isKnown(key(FIXTURES[0]!)), true);
    assert.deepEqual(results.bulkProgress(), {done: 0, total: 1});

    await passAll();
    assert.equal(results.checked('zxing'), 1);
    assert.equal(results.bulkProgress(), undefined);
  });

  test('keeps a failed decode until the user tries again', async () => {
    const results = createResults((worker) => {
      worker.postError = new Error('Cannot be cloned');
    });
    const fixture = FIXTURES[0]!;
    for (let i = 0; i < 5; i++) {
      mountTile(results, fixture);
      await settle();
    }
    assert.equal(results.get(key(fixture))!.status, 'error');
    assert.equal(logged(), 1);

    decodeAll(results, [fixture]);
    await settle();
    assert.equal(logged(), 2);
    assert.equal(results.bulkProgress(), undefined);

    results.reset();
    mountTile(results, fixture);
    await settle();
    assert.equal(logged(), 3);
    assert.equal(results.summary().zxing.error, 1);
  });

  test('does not retry a tile that failed while the run had not reached it', async () => {
    const results = createResults();
    const fixtures = FIXTURES.slice(0, 3);
    decodeAll(results, fixtures);
    await settle();
    mountTile(results, fixtures[2]!);
    await settle();
    const worker = workers[0]!;
    worker.respond({id: worker.requests.pop()!.id, error: 'Tile failure'});
    await settle();
    await passAll();

    assert.equal(results.bulkProgress(), undefined);
    assert.deepEqual(results.summary().zxing, {pass: 2, fail: 0, 'known-fail': 0, error: 1});
    assert.match(results.get(key(fixtures[2]!))!.message, /Tile failure/u);
  });

  test('reports that decoding is unavailable when the last workers fail without jobs', async () => {
    const results = createResults(undefined, 3);
    decodeAll(results, FIXTURES.slice(0, 1));
    await settle();
    workers[0]!.fail();
    await settle();
    assert.equal(results.bulkProgress(), undefined);
    assert.equal(results.unavailable(), false);

    workers[1]!.fail();
    workers[2]!.fail();
    await settle();
    assert.equal(results.unavailable(), true);
  });
});
