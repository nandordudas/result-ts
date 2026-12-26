/**
 * Result<T, E>: a value that is either a success (`Ok<T>`) or an expected failure (`Err<E>`).
 *
 * - Expected failures (validation, not found, network) → return `Err`.
 * - Bugs / invariant violations → keep throwing. `Result.gen` and the combinators do not catch them.
 *
 * Tagged errors: errors shaped `{ type: "SomeTag", ... }` get `catchTag` / `matchTag` support.
 *
 * Erasable syntax only: runs directly with Node's type stripping, no build step.
 *
 * @module
 */
import { fromAsync, genAsync, wrapAsync } from './async.ts'
import type { Err, Ok } from './core.ts'
import { err, isResult, isTagged, ok, setMessages } from './core.ts'
import { all, fromJSON, gen, isResultJSON, matchTag, tryCatch, wrap } from './sync.ts'

// The public API. The imported files also export internals, so every name is listed: no `export *`.
// A class or interface that a public signature mentions is listed too: a project that emits declarations must name it.
export { fromAsync, genAsync, ResultPromise, wrapAsync } from './async.ts'
export { Err, err, isResult, isTagged, Ok, ok, setMessages, UnwrapError } from './core.ts'
export type { Messages } from './messages.ts'
export type { TaggedBy } from './sync.ts'
export { all, assertErr, assertOk, fromJSON, gen, isResultJSON, matchTag, taggedBy, tryCatch, wrap } from './sync.ts'
export type { AnyResult, AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagHandlers, TagOf, WithoutTag } from './types.ts'

/** A success (`Ok<T>`) or an expected failure (`Err<E>`). Check `r.ok` to narrow it, or call the methods directly. */
export type Result<T, E = Error> = Ok<T, E> | Err<T, E>

/**
 * Same name as the `Result` type: usable as a type and as a value namespace.
 * Every member is also a standalone export; import those to let bundlers drop the rest.
 */
export const Result = {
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
  setMessages,
} as const
