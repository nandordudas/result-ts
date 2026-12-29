/**
 * Result<T, E>: a value that is either a success (`Ok<T>`) or an expected failure (`Err<E>`).
 *
 * - Expected failures (validation, not found, network) → return `Err`.
 * - Bugs / invariant violations → keep throwing. {@linkcode Result.gen} and the methods do not catch them.
 *
 * Errors shaped `{ type: 'SomeTag', … }` work with `catchTag` and {@linkcode Result.matchTag}.
 * @example
 * ```ts
 * import { err, ok } from '@nandordudas/result-ts'
 * import type { Result } from '@nandordudas/result-ts'
 *
 * type NotANumber = { type: 'NotANumber'; text: string }
 *
 * function parsePrice(text: string): Result<number, NotANumber> {
 *   const price = Number(text)
 *   return Number.isNaN(price) ? err({ type: 'NotANumber', text }) : ok(price)
 * }
 *
 * const label = parsePrice('12').match({
 *   ok: price => `${price} €`,
 *   err: e => `${e.text} is not a price`,
 * })
 * ```
 * @see {@link https://result-ts.dev | result-ts.dev} for the guide, recipes and API reference
 *
 * @module
 */
import { fromAsync, genAsync, rollbackOnErr, wrapAsync } from './async.ts'
import type { Err, Ok } from './core.ts'
import { err, isResult, isTagged, ok, setMessages } from './core.ts'
import { all, fromJSON, gen, isResultJSON, matchTag, tryCatch, wrap } from './sync.ts'

// The public API. The imported files also export internals, so every name is listed: no `export *`.
// A class or interface that a public signature mentions is listed too: a project that emits declarations must name it.
export { fromAsync, genAsync, ResultPromise, rollbackOnErr, wrapAsync } from './async.ts'
export { Err, err, isResult, isTagged, Ok, ok, setMessages, UnwrapError } from './core.ts'
export type { Messages } from './messages.ts'
export type { TaggedBy } from './sync.ts'
export { all, assertErr, assertOk, fromJSON, gen, isResultJSON, matchTag, taggedBy, tryCatch, wrap } from './sync.ts'
export type { AnyResult, AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagHandlers, TagOf, WithoutTag } from './types.ts'

/**
 * A success (`Ok<T>`) or an expected failure (`Err<E>`). Check `r.ok` to narrow it, or call the methods directly.
 * @example
 * ```ts
 * if (r.ok) console.log(r.value)
 * else console.error(r.error)
 * ```
 * @see {@link https://result-ts.dev/guide/handling | Handling results}
 * @since 1.0
 */
export type Result<T, E = Error> = Ok<T, E> | Err<T, E>

/**
 * The helpers in one object, under the same name as the `Result` type. Every member is also a standalone export; import
 * those to let bundlers drop the rest.
 * @see {@link https://result-ts.dev/reference/api#result-namespace | API reference} for each member
 * @since 1.0
 */
// The type is written out for JSR: the declarations it generates lose the members of an inferred one.
export const Result: {
  readonly ok: typeof ok
  readonly err: typeof err
  readonly is: typeof isResult
  readonly isJSON: typeof isResultJSON
  readonly fromJSON: typeof fromJSON
  readonly isTagged: typeof isTagged
  readonly try: typeof tryCatch
  readonly fromAsync: typeof fromAsync
  readonly wrap: typeof wrap
  readonly wrapAsync: typeof wrapAsync
  readonly all: typeof all
  readonly matchTag: typeof matchTag
  readonly gen: typeof gen
  readonly genAsync: typeof genAsync
  readonly rollbackOnErr: typeof rollbackOnErr
  readonly setMessages: typeof setMessages
} = {
  ok,
  err,
  is: isResult,
  isJSON: isResultJSON,
  fromJSON,
  isTagged,
  try: tryCatch,
  fromAsync,
  wrap,
  wrapAsync,
  all,
  matchTag,
  gen,
  genAsync,
  rollbackOnErr,
  setMessages,
}
