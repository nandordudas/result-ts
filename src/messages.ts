/**
 * Default texts of the errors this library throws, one export per message.
 * Import them to build your own set. A module with the same export names can be passed to `setMessages`,
 * also when it is loaded lazily: `setMessages(await import('./my-messages.ts'))`.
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

/** `gen` / `genAsync` when the body yields again during cleanup. */
export const gen: string =
  'Result.gen: the generator yielded again while closing (yield* inside finally?); cleanup did not finish'
