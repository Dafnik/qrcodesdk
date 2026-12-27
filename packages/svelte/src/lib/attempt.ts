/** An error kept as a value. */
export class Failure {
  readonly error: unknown;

  constructor(error: unknown) {
    this.error = error;
  }
}

/**
 * Runs a computation and returns its error as a value.
 *
 * Svelte evaluates the changed `$derived` values of an effect before it runs it. If one of them
 * throws, the effect never runs and cannot remove the previous QR code, so everything that can
 * fail returns its error instead. The server has no previous QR code, so errors throw there.
 */
export function attempt<T>(compute: () => T): T | Failure {
  try {
    return compute();
  } catch (error) {
    if (typeof document === 'undefined') throw error;

    return new Failure(error);
  }
}

/** Returns the value of an attempt or throws its error. */
export function unwrap<T>(result: T | Failure): T {
  if (result instanceof Failure) throw result.error;
  return result;
}
