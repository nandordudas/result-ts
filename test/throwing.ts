// Helpers for tests about thrown values.

/** A function that throws `thrown`. */
export const raise = (thrown: unknown) => (): never => {
  throw thrown
}

/** What `run` throws, for checks that `toThrow` cannot make: which object it is, or its `cause`. */
export function thrownBy(run: () => unknown): Error {
  try {
    run()
  } catch (thrown) {
    return thrown as Error
  }
  throw new Error('nothing was thrown')
}
