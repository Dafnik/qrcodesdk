import type {DecodeWorker} from './decode-pool';
import type {DecodeWorkerRequest, DecodeWorkerResponse} from './decode-worker';

/** Stands in for a decode worker in tests. The test decides when and how it responds. */
export class FakeDecodeWorker implements DecodeWorker {
  /** Requests without a response yet. */
  readonly requests: DecodeWorkerRequest[] = [];
  terminated = false;
  postError: Error | undefined;

  private readonly events = new EventTarget();

  addEventListener: DecodeWorker['addEventListener'] = (
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) => this.events.addEventListener(type, listener);

  postMessage(request: DecodeWorkerRequest): void {
    if (this.postError) throw this.postError;
    this.requests.push(request);
  }

  terminate(): void {
    this.terminated = true;
  }

  /** Answers the oldest request with a pass. */
  pass(): void {
    const {id, decoders} = this.requests.shift()!;
    this.respond({
      id,
      results: decoders.map((decoder) => [
        decoder,
        {status: 'pass', message: 'Decoded.', durationMs: 1},
      ]),
    });
  }

  respond(data: DecodeWorkerResponse): void {
    this.events.dispatchEvent(Object.assign(new Event('message'), {data}));
  }

  /** Fails like a script that did not load, or like an uncaught error if there is a message. */
  fail(message?: string): void {
    this.events.dispatchEvent(Object.assign(new Event('error'), message ? {message} : {}));
  }

  failToRead(): void {
    this.events.dispatchEvent(new Event('messageerror'));
  }
}
