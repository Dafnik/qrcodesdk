/** An error kept as the value of a computed ref. */
export class Failure {
  readonly error: unknown;

  constructor(error: unknown) {
    this.error = error;
  }
}

/**
 * Runs a computation and returns its error as a value.
 *
 * Vue evaluates the changed computed refs of a render or effect before it runs it. If one of them
 * throws, the update never runs and cannot remove the previous QR code, so every computed ref that
 * can fail returns its error instead.
 */
export function attempt<T>(compute: () => T): T | Failure {
  try {
    return compute();
  } catch (error) {
    return new Failure(error);
  }
}

/** Returns the value of an attempt or throws its error. */
export function unwrap<T>(result: T | Failure): T {
  if (result instanceof Failure) throw result.error;
  return result;
}
