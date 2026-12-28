import assert from 'node:assert/strict';
import {afterEach, beforeEach, describe, test, vi} from 'vite-plus/test';

import {DecodePool} from './decode-pool.ts';
import {FakeDecodeWorker} from './fake-decode-worker.ts';

let workers: FakeDecodeWorker[];

function createPool(size: number, prepare?: (worker: FakeDecodeWorker) => void): DecodePool {
  return new DecodePool(size, () => {
    const worker = new FakeDecodeWorker();
    prepare?.(worker);
    workers.push(worker);
    return worker;
  });
}

function render(pool: DecodePool, id = 'fixture') {
  const job = pool.render(id, 'png', ['zxing']);
  // Tests look at rejections later than Node.js reports them as unhandled.
  job.catch(() => undefined);
  return job;
}

beforeEach(() => {
  workers = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('DecodePool', () => {
  test('gives each job to the worker with the fewest pending jobs', async () => {
    const pool = createPool(2);
    const jobs = [render(pool), render(pool), render(pool)];
    assert.deepEqual(
      workers.map(({requests}) => requests.length),
      [2, 1],
    );

    workers[1]!.pass();
    assert.equal((await jobs[1]!)[0]![1].status, 'pass');
    void render(pool);
    assert.equal(workers[1]!.requests.length, 1);
    assert.equal(workers.length, 2);
  });

  test('replaces a worker that failed to load', async () => {
    const pool = createPool(2);
    const lost = render(pool);
    const kept = render(pool);
    workers[0]!.fail();

    await assert.rejects(lost, /could not be loaded/u);
    assert.equal(workers[0]!.terminated, true);
    assert.equal(pool.unavailable, false);

    const later = render(pool);
    assert.equal(workers.length, 3);
    assert.equal(workers[0]!.requests.length, 1);
    workers[1]!.pass();
    workers[2]!.pass();
    await Promise.all([kept, later]);
  });

  test('rejects every job of a worker that crashed and leaves the others running', async () => {
    const pool = createPool(2);
    const jobs = [render(pool), render(pool), render(pool), render(pool)];
    workers[0]!.fail('Out of memory');

    await assert.rejects(jobs[0]!, /Out of memory/u);
    await assert.rejects(jobs[2]!, /Out of memory/u);
    workers[1]!.pass();
    workers[1]!.pass();
    await Promise.all([jobs[1], jobs[3]]);
  });

  test('replaces a worker whose response cannot be read', async () => {
    const pool = createPool(1);
    const job = render(pool);
    workers[0]!.failToRead();

    await assert.rejects(job, /could not be read/u);
    assert.equal(workers[0]!.terminated, true);
    const later = render(pool);
    workers[1]!.pass();
    await later;
  });

  test('keeps the worker when a request cannot be posted', async () => {
    const pool = createPool(1);
    const first = render(pool);
    workers[0]!.postError = new Error('Cannot be cloned');
    await assert.rejects(render(pool), /Cannot be cloned/u);

    workers[0]!.postError = undefined;
    workers[0]!.pass();
    await first;
    const later = render(pool);
    workers[0]!.pass();
    await later;
    assert.equal(workers.length, 1);
  });

  test('stops starting workers that never load until it may retry', async () => {
    const pool = createPool(2, (worker) => queueMicrotask(() => worker.fail()));
    for (let i = 0; i < 50; i++) await assert.rejects(render(pool));
    assert.equal(pool.unavailable, true);
    assert.equal(workers.length, 4);

    pool.retry();
    assert.equal(pool.unavailable, false);
    await assert.rejects(render(pool));
    assert.equal(workers.length, 6);
  });

  test('stops when workers cannot even be constructed', async () => {
    let attempts = 0;
    const pool = new DecodePool(4, () => {
      attempts++;
      throw new Error('Blocked');
    });
    await assert.rejects(render(pool), /could not start/u);
    await assert.rejects(render(pool), /could not start/u);
    assert.equal(attempts, 3);
    assert.equal(pool.unavailable, true);
  });

  test('keeps replacing workers that crash now and then', async () => {
    const pool = createPool(1);
    for (let i = 0; i < 10; i++) {
      const passed = render(pool);
      workers.at(-1)!.pass();
      await passed;
      const crashed = render(pool);
      workers.at(-1)!.fail('Crash');
      await assert.rejects(crashed, /Crash/u);
    }
    assert.equal(pool.unavailable, false);
  });
});
