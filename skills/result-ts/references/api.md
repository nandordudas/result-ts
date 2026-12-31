# API sheet

```ts
import {
  assertErr,
  assertOk,
  Err,
  err,
  isResultJSON,
  isTagged,
  matchTag,
  Ok,
  ok,
  Result,
  ResultPromise,
  setMessages,
  taggedBy,
  UnwrapError,
} from '@nandordudas/result-ts'
import type {
  AnyResult,
  AsyncResult,
  ByTag,
  ErrOf,
  Messages,
  OkOf,
  ResultJSON,
  TaggedBy,
  TagHandlers,
  TagOf,
  WithoutTag,
} from '@nandordudas/result-ts'
import { defineMessages } from '@nandordudas/result-ts/messages'
```

## Constructors

| Signature                                  | Notes                   |
| ------------------------------------------ | ----------------------- |
| `ok(): Result<void, never>`                | success without a value |
| `ok<T>(value: T): Result<T, never>`        |                         |
| `err<const E>(error: E): Result<never, E>` | keeps literal types     |

## Methods (on `Ok` and `Err`, callable before narrowing)

| Method                            | Ok(v)                 | Err(e)                                                               |
| --------------------------------- | --------------------- | -------------------------------------------------------------------- |
| `ok` (property)                   | `true`                | `false`                                                              |
| `isOk()` / `isErr()`              | type guards           | type guards                                                          |
| `map(f)`                          | `Ok(f(v))`            | `Err(e)`                                                             |
| `mapErr(f)`                       | `Ok(v)`               | `Err(f(e))`                                                          |
| `andThen(f)`                      | `f(v)`                | `Err(e)`                                                             |
| `orElse(f)`                       | `Ok(v)`               | `f(e)`                                                               |
| `catchTag(tag, f)`                | `Ok(v)`               | `f(e)` if `e.type === tag`, else `Err(e)`; tag removed from the type |
| `inspect(f)` / `inspectErr(f)`    | runs `f(v)` / no-op   | no-op / runs `f(e)`; both return the same instance                   |
| `match({ ok, err })`              | `ok(v)`               | `err(e)`                                                             |
| `unwrapOr(x)` / `unwrapOrElse(f)` | `v`                   | `x` / `f(e)`                                                         |
| `unwrap()` / `expect(msg)`        | `v`                   | throws `UnwrapError` (`cause` = e)                                   |
| `unwrapErr()`                     | throws `UnwrapError`  | `e`                                                                  |
| `toJSON()`                        | `{ ok: true, value }` | `{ ok: false, error }`                                               |

Properties after narrowing: `Ok#value`, `Err#error`. Results are immutable; a passed-through result is the same instance.

A function without a return type has a union of results as its type (`Result<A, E1> | Result<B, E2>`). `map`, `match`, `unwrapOr` and `yield*` work on it; `catchTag`, `assertOk`, `assertErr`, `Result.all` with an iterable and `Result.fromJSON` do since 1.10. In older versions, and for a callback of `andThen` / `orElse` that returns different tagged errors, write the return type.

## `Result` namespace

| Function                                                        | Notes                                                                                                                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Result.gen(function* () {…})`                                  | `yield*` unwraps Ok or returns the first Err; closes the generator (disposes `using`) on Err; exceptions propagate                                                 |
| `Result.genAsync(async function* () {…})`                       | async version; `yield* await asyncResult`. Both take the `this` of the body first (since 1.9): `Result.gen(this, function* () {…})`                                |
| `Result.rollbackOnErr(run, body)`                               | since 1.6; transaction that commits on Ok, rolls back on Err; `run` is `callback => db.transaction(callback)`, `body` is `tx => AsyncResult`; driver errors reject |
| `Result.all(tuple \| iterable \| record)`                       | first Err, or all values in the input's shape                                                                                                                      |
| `Result.try(f, onThrow?)`                                       | default error type `Error`                                                                                                                                         |
| `Result.fromAsync(f, onReject?)`                                | never rejects; catches sync throws too                                                                                                                             |
| `Result.wrap(fn, onThrow?)` / `Result.wrapAsync(fn, onReject?)` | lift a function, keep its parameters and `this` (wrapped methods work)                                                                                             |
| `Result.matchTag(e, handlers)`                                  | exhaustive over `e.type`; since 1.8 a handler for a tag `e` cannot have is a compile error too; `TypeError` at runtime for a tag without an own handler            |
| `Result.isTagged(value, tag)`                                   | type guard                                                                                                                                                         |
| `Result.is(x)`                                                  | Ok or Err (brand-based, works across package copies)                                                                                                               |
| `Result.isJSON(x)` / `Result.fromJSON(json)`                    | shape check / rebuild (`TypeError` if malformed)                                                                                                                   |

## Standalone exports

Every namespace member is also exported on its own (lets bundlers drop the rest): `ok`, `err`, `gen`, `genAsync`, `rollbackOnErr`, `all`, `tryCatch` (= `Result.try`), `fromAsync`, `wrap`, `wrapAsync`, `matchTag`, `isTagged`, `isResult` (= `Result.is`), `isResultJSON` (= `Result.isJSON`), `fromJSON`, `setMessages`.

Also: `assertOk(r, msg?)`, `assertErr(r, msg?)` (assertion functions), `UnwrapError`, classes `Ok` / `Err`.

## Error messages

The library's own errors show a key, with the payload in `cause`: `result-ts:unwrap`, `unwrapErr`, `assertOk`, `assertErr`, `matchTag`, `fromJSON`, `gen`, `rollbackOnErr`, `nonError`. Texts are opt-in and global: set them once in the application, never in a library.

- English: `setMessages(await import('@nandordudas/result-ts/messages'))`.
- Your own or a translation: `setMessages(defineMessages({ unwrap: '…', … }))`. `defineMessages` requires a text for every key (compile error and `TypeError`) and rejects a misspelled one (compile error).
- Some only: `setMessages({ unwrap: '…' })`; the rest show their key. Every call replaces the whole set; `setMessages({})` resets.
- A text is a string or a function that returns one when the error is thrown. `matchTag` receives the tag, or `{tag}` in a string.

## `ResultPromise` (async chaining)

`ResultPromise.from(resultOrPromise)` returns a `Promise<Result<T, E>>` subclass with `map`, `mapErr`, `andThen`, `orElse`, `catchTag`, `inspect`, `inspectErr` (callbacks may be async or return `Promise<Result>`) and `match`, `unwrap`, `expect` (since 1.8), `unwrapOr`, `unwrapOrElse` (return plain promises). Assignable to `AsyncResult`; never catches a throwing callback.

## `taggedBy(key)`

`const { isTagged, matchTag, catchTag } = taggedBy('_tag')`: the tag helpers for unions discriminated by another field. `catchTag(result, tag, f)` is a function. Types: `TagOf<E, '_tag'>`, `ByTag<E, K, '_tag'>`, `WithoutTag<E, K, '_tag'>`.

## Mini entry (since 1.11)

`@nandordudas/result-ts/mini`: results as plain objects (`{ ok: true, value }` / `{ ok: false, error }`) with functions instead of methods. Use it only where the project already does, or when bundle size or plain, cloneable results matter; otherwise use the main entry.

- Functions: `ok(value?)`, `err(error)`, `map(r, f)`, `mapErr(r, f)`, `andThen(r, f)`, `unwrapOr(r, x)`, `all(array)`, `tryCatch(f, onThrow)`, `fromAsync(f, onThrow)` (`onThrow` is required), `matchTag(e, handlers)`, `gen(body)`, `genAsync(body)`, `use(r)`.
- Write `yield* use(r)` in `gen` and `genAsync`: `yield* r` does not work on a plain object.
- Types: `Result<T, E = Error>`, `Ok<T>`, `Err<E>`, `AsyncResult`, `AnyResult`, `OkOf<R>`, `ErrOf<R>`.
- A full result can be passed to every mini function. A mini result needs `fromJSON(r)` before full code takes it. `isResult`, `instanceof` and `setMessages` do not know mini.

## Types

`Result<T, E = Error>`, `AsyncResult<T, E = Error>` (`Promise<Result<T, E>>`), `ResultJSON<T, E>`, `OkOf<X>` / `ErrOf<X>` (X = result, promise or function), `TagOf<E, Key = 'type'>`, `ByTag<E, K, Key = 'type'>`, `WithoutTag<E, K, Key = 'type'>` (what `catchTag` leaves), `TagHandlers<E, R = unknown, Key = 'type'>` (one handler per tag, for a table outside the `matchTag` call), `AnyResult` (`Result<unknown, unknown>`, a constraint), `TaggedBy<Key>` (what `taggedBy(key)` returns).

Full docs: https://result-ts.dev/
