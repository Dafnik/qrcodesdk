import type {DecodeResult, DecoderId, KnownDecodeIssues, Raster} from './decode';
import type {DecodeWorkerRequest, DecodeWorkerResponse} from './decode-worker';
import type {RendererId} from './renderers';

export type DecodeEntries = readonly [DecoderId, DecodeResult][];

/** The parts of `Worker` the pool uses, so tests can replace it. */
export type DecodeWorker = Pick<Worker, 'addEventListener' | 'postMessage' | 'terminate'>;

type PoolWorker = {
  readonly worker: DecodeWorker;
  readonly pending: Map<
    number,
    {resolve: (results: DecodeEntries) => void; reject: (error: Error) => void}
  >;
};

/** Leaves one core for the page, and caps the workers that each load ZXing. */
const POOL_SIZE = Math.min(16, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));

/** Failures without a response in between after which the pool stops starting workers. */
const MAX_FAILURES = 3;

function createDecodeWorker(): DecodeWorker {
  return new Worker(new URL('./decode-worker.ts', import.meta.url), {
    type: 'module',
    name: 'qrcodesdk-decode',
  });
}

/**
 * Renders and decodes in Web Workers, so large runs use every core. Each job goes to the worker
 * with the fewest pending jobs. The workers start on first use. A failed worker rejects its jobs
 * and leaves the pool, and the next job starts a replacement, unless workers keep failing.
 */
export class DecodePool {
  /** How many jobs keep every worker busy without queueing much work that a cancel discards. */
  readonly capacity: number;
  /** Runs after a worker failed, even if it had no jobs, because `unavailable` may have changed. */
  onWorkerFailure: (() => void) | undefined;

  private readonly workers = new Set<PoolWorker>();
  /** Worker failures since the last response of any worker. */
  private failures = 0;
  private nextId = 0;

  constructor(
    private readonly size = POOL_SIZE,
    private readonly createWorker: () => DecodeWorker = createDecodeWorker,
  ) {
    this.capacity = size * 2;
  }

  /** Whether no worker is left and the pool gave up starting new ones. Every job then rejects. */
  get unavailable(): boolean {
    return this.workers.size === 0 && this.failures >= MAX_FAILURES;
  }

  /** Lets a pool that gave up start workers again. Call it on user actions only. */
  retry(): void {
    this.failures = 0;
  }

  /** Renders a fixture with a raster renderer in a worker, then decodes it. Not for SVG. */
  render(
    fixtureId: string,
    renderer: Exclude<RendererId, 'svg'>,
    decoders: readonly DecoderId[],
  ): Promise<DecodeEntries> {
    return this.post({id: this.nextId++, kind: 'render', fixtureId, renderer, decoders});
  }

  /** Decodes pixels the page rasterized. Transfers the pixel buffer to the worker. */
  decode(
    raster: Raster,
    payload: string,
    decoders: readonly DecoderId[],
    knownIssues?: KnownDecodeIssues,
  ): Promise<DecodeEntries> {
    const transfer = typeof raster.pixels === 'string' ? [] : [raster.pixels.data.buffer];
    return this.post(
      {id: this.nextId++, kind: 'raster', raster, payload, decoders, knownIssues},
      transfer,
    );
  }

  private async post(
    request: DecodeWorkerRequest,
    transfer: Transferable[] = [],
  ): Promise<DecodeEntries> {
    this.fill();
    let target: PoolWorker | undefined;
    for (const candidate of this.workers) {
      if (!target || candidate.pending.size < target.pending.size) target = candidate;
    }
    if (!target) throw new Error('The decode workers could not start.');

    const {worker, pending} = target;
    return new Promise((resolve, reject) => {
      // Throws when the request cannot be cloned, which rejects this job only.
      worker.postMessage(request, transfer);
      pending.set(request.id, {resolve, reject});
    });
  }

  /** Starts the missing workers, unless too many failed in a row. */
  private fill(): void {
    while (this.workers.size < this.size && this.failures < MAX_FAILURES) {
      try {
        this.start();
      } catch (error) {
        this.failures++;
        console.error('Starting a decode worker failed', error);
      }
    }
  }

  private start(): void {
    const worker = this.createWorker();
    const poolWorker: PoolWorker = {worker, pending: new Map()};
    worker.addEventListener('message', ({data}: MessageEvent<DecodeWorkerResponse>) => {
      const job = poolWorker.pending.get(data.id);
      if (!job) return;
      this.failures = 0;
      poolWorker.pending.delete(data.id);
      if ('error' in data) job.reject(new Error(data.error));
      else job.resolve(data.results);
    });
    // A script that failed to load fires a plain event without a message.
    worker.addEventListener('error', ({message}) =>
      this.remove(poolWorker, message || 'its script could not be loaded'),
    );
    // The response names no job, so the job it belongs to would never settle.
    worker.addEventListener('messageerror', () =>
      this.remove(poolWorker, 'its response could not be read'),
    );
    this.workers.add(poolWorker);
  }

  /** Terminates a failed worker, even if it may still run, and rejects its jobs. */
  private remove(poolWorker: PoolWorker, reason: string): void {
    if (!this.workers.delete(poolWorker)) return;
    this.failures++;
    poolWorker.worker.terminate();
    const error = new Error(`A decode worker failed: ${reason}`);
    for (const job of poolWorker.pending.values()) job.reject(error);
    poolWorker.pending.clear();
    this.onWorkerFailure?.();
  }
}
