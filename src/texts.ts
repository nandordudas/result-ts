/**
 * The English texts of the errors this library throws. One export per key: a bundle with a translation drops them.
 * Public through the `/messages` entry; the main entry must not import it, or every bundle pays for the texts.
 *
 * @module
 */

/** `unwrap` on an `Err`. */
export const unwrap: string = 'Called unwrap on Err'

/** `unwrapErr` on an `Ok`. */
export const unwrapErr: string = 'Called unwrapErr on Ok'

/** `assertOk` on an `Err`, when called without its own message. */
export const assertOk: string = 'Expected Ok, got Err'

/** `assertErr` on an `Ok`, when called without its own message. */
export const assertErr: string = 'Expected Err, got Ok'

/** `matchTag` without a handler for the tag. `tag` is quoted and escaped, so it is safe to log. */
export const matchTag = (tag: string): string => `matchTag: no handler for ${tag}`

/** `fromJSON` on a value of another shape. */
export const fromJSON: string = 'Result.fromJSON: expected { ok: true, value } or { ok: false, error }'

/** `gen` / `genAsync` when the body stops early and a `finally` block uses `yield*` on another `Err`. */
export const gen: string = 'Result.gen: yield* on an Err inside a finally block; the rest of that block was skipped'

/** `rollbackOnErr`: `run` resolved, but the callback it received had not finished. */
export const rollbackOnErr: string =
  'Result.rollbackOnErr: run resolved before its callback finished; return the promise of the transaction'

/** The `Error` that `Result.try` and `fromAsync` make of a thrown value without a text of its own, e.g. `Object.create(null)`. */
export const nonError: string = 'Non-Error value thrown'
