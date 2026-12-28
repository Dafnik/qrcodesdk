import {Injectable, InjectionToken, inject, signal} from '@angular/core';

import type {DevFixture} from '../fixtures/fixture-catalog';
import {DECODERS, type DecodeResult, type DecodeStatus, type DecoderId} from '../rendering/decode';
import {type DecodeEntries, DecodePool} from '../rendering/decode-pool';
import {renderHeadless} from '../rendering/headless-render';
import {type RenderedOutput, rasterize} from '../rendering/rasterize';
import type {RendererId} from '../rendering/renderers';

export function resultKey(fixture: DevFixture, renderer: RendererId, decoder: DecoderId): string {
  return `${fixture.id}|${renderer}|${decoder}`;
}

type Counts = Readonly<Record<DecodeStatus, number>>;
type DecoderCounts = Readonly<Record<DecoderId, Counts>>;

const EMPTY_COUNTS: Counts = {pass: 0, fail: 0, 'known-fail': 0, error: 0};

type MutableDecoderCounts = Record<DecoderId, Record<DecodeStatus, number>>;

/** A pair of a "Decode all" run, with the missing or failed results it had when the run began. */
type BulkPair = {
  readonly fixture: DevFixture;
  readonly renderer: RendererId;
  readonly before: ReadonlyMap<DecoderId, DecodeResult | undefined>;
};

/** Copies the counts of every decoder, so the copy can be published or updated. */
function copyDecoderCounts(counts: (decoder: DecoderId) => Counts): MutableDecoderCounts {
  return Object.fromEntries(DECODERS.map(({id}) => [id, {...counts(id)}])) as MutableDecoderCounts;
}

function emptyDecoderCounts(): MutableDecoderCounts {
  return copyDecoderCounts(() => EMPTY_COUNTS);
}

export const DECODE_POOL = new InjectionToken('Decode pool', {
  providedIn: 'root',
  factory: () => new DecodePool(),
});

/**
 * Decoder results of the current run, one per fixture, renderer, and decoder. Workers render and
 * decode in parallel, so scrolling stays responsive, and signal updates are batched per animation
 * frame, so thousands of results don't recompute filters thousands of times.
 */
@Injectable({providedIn: 'root'})
export class DecodeResults {
  private readonly pool = inject(DECODE_POOL);
  /** Failed decodes are kept as `error` results, so only a new run or "Decode all" retries them. */
  private readonly results = new Map<string, DecodeResult>();
  /**
   * The running jobs, which settle once their result is stored. Pairs that "Decode all" has not
   * started are not in here, so a cancel leaves nothing behind that tiles or a new run wait for.
   */
  private readonly jobs = new Map<string, Promise<void>>();
  private generation = 0;
  /** Identifies the running "Decode all", so a cancel or a reset stops it. */
  private bulkRun = 0;
  private bulkDone = 0;
  private flushScheduled = false;
  private counts = emptyDecoderCounts();

  private readonly _version = signal(0);
  private readonly _counts = signal<DecoderCounts>(emptyDecoderCounts());
  private readonly _bulk = signal<{done: number; total: number} | undefined>(undefined);
  private readonly _unavailable = signal(false);
  private readonly _runId = signal(0);

  /** Changes whenever results change. Read it to make a computed depend on results. */
  readonly version = this._version.asReadonly();
  /** Result counts per decoder. */
  readonly summary = this._counts.asReadonly();
  /** Progress of "Decode all", or `undefined` when it isn't running. */
  readonly bulkProgress = this._bulk.asReadonly();
  /** Whether the workers could not start, so nothing decodes until the user tries again. */
  readonly unavailable = this._unavailable.asReadonly();
  /** Changes when results are reset, so tiles that stay mounted across runs decode again. */
  readonly runId = this._runId.asReadonly();

  constructor() {
    this.pool.onWorkerFailure = () => this.scheduleFlush();
  }

  /** Results of one decoder, without the failed attempts. */
  checked(decoder: DecoderId): number {
    const counts = this._counts()[decoder];
    return counts.pass + counts.fail + counts['known-fail'];
  }

  get(key: string): DecodeResult | undefined {
    return this.results.get(key);
  }

  /** Whether a decode finished, failed, or is running, so a tile must not start one. */
  isKnown(key: string): boolean {
    return this.results.has(key) || this.jobs.has(key);
  }

  /** Drops all results and cancels queued decodes and "Decode all". */
  reset(): void {
    this.generation++;
    this.bulkRun++;
    this.pool.retry();
    this._runId.update((id) => id + 1);
    this.results.clear();
    this.jobs.clear();
    this.counts = emptyDecoderCounts();
    this._bulk.set(undefined);
    this.scheduleFlush();
  }

  /** Decodes the decoders that were not tried yet for output a mounted component rendered. */
  decode(
    fixture: DevFixture,
    renderer: RendererId,
    output: RenderedOutput | undefined,
    decoders: readonly DecoderId[],
  ): void {
    const missing = decoders.filter(
      (decoder) => !this.isKnown(resultKey(fixture, renderer, decoder)),
    );
    if (missing.length === 0) return;
    // Rasterizes right away, before a recycled tile replaces the output.
    const raster = rasterize(output);
    void this.start(
      fixture,
      renderer,
      missing,
      raster.then((pixels) =>
        this.pool.decode(pixels, fixture.payload, missing, fixture.knownDecodeIssues),
      ),
    );
  }

  /**
   * Renders and decodes every fixture × renderer pair without a result, including failed ones,
   * without mounting components. Workers render the raster outputs; the page renders and rasterizes
   * SVG, which workers cannot decode.
   */
  decodeAll(
    fixtures: readonly DevFixture[],
    renderers: readonly RendererId[],
    decoders: readonly DecoderId[],
  ): void {
    if (this._bulk()) return;
    const pairs: BulkPair[] = [];
    for (const fixture of fixtures) {
      for (const renderer of renderers) {
        const before = new Map<DecoderId, DecodeResult | undefined>();
        for (const decoder of decoders) {
          const result = this.results.get(resultKey(fixture, renderer, decoder));
          if (!result || result.status === 'error') before.set(decoder, result);
        }
        if (before.size > 0) pairs.push({fixture, renderer, before});
      }
    }
    if (pairs.length === 0) return;

    this.pool.retry();
    this.bulkDone = 0;
    this._bulk.set({done: 0, total: pairs.length});
    this.scheduleFlush();
    void this.runBulk(++this.bulkRun, pairs);
  }

  /** Stops "Decode all". Jobs that already run finish, and their results still count. */
  cancelDecodeAll(): void {
    this.bulkRun++;
    this._bulk.set(undefined);
  }

  /**
   * Keeps `pool.capacity` pairs in flight until all are done, the run is cancelled, or no worker
   * can start.
   */
  private async runBulk(run: number, pairs: readonly BulkPair[]): Promise<void> {
    const inFlight = new Set<Promise<void>>();
    for (const pair of pairs) {
      const job = this.decodePair(pair).then(() => {
        inFlight.delete(job);
        if (run !== this.bulkRun) return;
        this.bulkDone++;
        this.scheduleFlush();
      });
      inFlight.add(job);
      if (inFlight.size >= this.pool.capacity) await Promise.race(inFlight);
      if (run !== this.bulkRun) return;
      if (this.pool.unavailable) break;
    }
    await Promise.all(inFlight);
    if (run === this.bulkRun) this._bulk.set(undefined);
  }

  /**
   * Waits for the jobs that tiles or a cancelled run began, and decodes the rest, except what a
   * tile finished or failed to decode since the run began.
   */
  private async decodePair({fixture, renderer, before}: BulkPair): Promise<void> {
    const jobs: Promise<void>[] = [];
    const missing: DecoderId[] = [];
    for (const [decoder, result] of before) {
      const key = resultKey(fixture, renderer, decoder);
      const running = this.jobs.get(key);
      if (running) jobs.push(running);
      else if (this.results.get(key) === result) missing.push(decoder);
    }
    if (missing.length > 0) {
      jobs.push(
        this.start(fixture, renderer, missing, this.decodeHeadless(fixture, renderer, missing)),
      );
    }
    await Promise.all(jobs);
  }

  private async decodeHeadless(
    fixture: DevFixture,
    renderer: RendererId,
    decoders: readonly DecoderId[],
  ): Promise<DecodeEntries> {
    if (renderer !== 'svg') return this.pool.render(fixture.id, renderer, decoders);
    let output: RenderedOutput | undefined;
    try {
      output = renderHeadless(fixture, renderer);
    } catch (error) {
      console.error(`Rendering ${fixture.id} with ${renderer} failed`, error);
    }
    const raster = await rasterize(output);
    return this.pool.decode(raster, fixture.payload, decoders, fixture.knownDecodeIssues);
  }

  /** Tracks a job until its results, or `error` results if it failed, are stored. Never rejects. */
  private start(
    fixture: DevFixture,
    renderer: RendererId,
    decoders: readonly DecoderId[],
    entries: Promise<DecodeEntries>,
  ): Promise<void> {
    const generation = this.generation;
    const job = entries
      .catch((error: unknown): DecodeEntries => {
        console.error(`Decoding ${fixture.id} with ${renderer} failed`, error);
        const message = error instanceof Error ? error.message : String(error);
        return decoders.map((decoder) => [decoder, {status: 'error', message, durationMs: 0}]);
      })
      .then((results) => {
        // A reset already dropped the job, and the new run may have started the same one.
        if (generation === this.generation) this.storeAll(fixture, renderer, results);
      });
    for (const decoder of decoders) this.jobs.set(resultKey(fixture, renderer, decoder), job);
    return job;
  }

  private storeAll(
    fixture: DevFixture,
    renderer: RendererId,
    results: Iterable<readonly [DecoderId, DecodeResult]>,
  ): void {
    for (const [decoder, result] of results) {
      const key = resultKey(fixture, renderer, decoder);
      const previous = this.results.get(key);
      if (previous) this.counts[decoder][previous.status]--;
      this.results.set(key, result);
      this.jobs.delete(key);
      this.counts[decoder][result.status]++;
    }
    this.scheduleFlush();
  }

  private scheduleFlush(): void {
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    requestAnimationFrame(() => {
      this.flushScheduled = false;
      this._counts.set(copyDecoderCounts((decoder) => this.counts[decoder]));
      this._version.update((version) => version + 1);
      this._unavailable.set(this.pool.unavailable);
      const bulk = this._bulk();
      if (bulk && bulk.done !== this.bulkDone) this._bulk.set({...bulk, done: this.bulkDone});
    });
  }
}
