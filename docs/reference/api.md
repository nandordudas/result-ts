# API

```ts
import { err, gen, ok, Result, ResultPromise, taggedBy } from '@nandordudas/result-ts'
import type { AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagOf } from '@nandordudas/result-ts'
```

Every member of the `Result` namespace is also a standalone export (`Result.gen` is `gen`, `Result.try` is `tryCatch`). Both forms are the same functions; standalone imports let a bundler drop what you do not use.

## Constructors

| Signature                                  | Description                     |
| ------------------------------------------ | ------------------------------- |
| `ok(): Result<void, never>`                | success without a value         |
| `ok<T>(value: T): Result<T, never>`        | success                         |
| `err<const E>(error: E): Result<never, E>` | failure; literal types are kept |

## Methods (on `Ok` and `Err`)

| Method                         | Returns                                          | Description                             |
| ------------------------------ | ------------------------------------------------ | --------------------------------------- |
| `ok`                           | `true` / `false`                                 | discriminant; `if (r.ok)` narrows       |
| `isOk()` / `isErr()`           | type guard                                       | narrows to `Ok` / `Err`                 |
| `map(f)`                       | `Result<U, E>`                                   | transform the value                     |
| `mapErr(f)`                    | `Result<T, F>`                                   | transform the error                     |
| `andThen(f)`                   | `Result<U, E \| F>`                              | chain a step that can fail              |
| `orElse(f)`                    | `Result<T \| U, F>`                              | recover from an `Err`                   |
| `catchTag(tag, f)`             | `Result<T \| U, Exclude<E, { type: tag }> \| F>` | recover one tagged variant              |
| `inspect(f)` / `inspectErr(f)` | same instance                                    | side effect on value / error            |
| `match({ ok, err })`           | `A \| B`                                         | handle both cases                       |
| `unwrapOr(fallback)`           | `T \| U`                                         | value or fallback                       |
| `unwrapOrElse(f)`              | `T \| U`                                         | value or computed fallback              |
| `unwrap()`                     | `T`                                              | value, or throws `UnwrapError`          |
| `expect(message)`              | `T`                                              | value, or throws `UnwrapError(message)` |
| `unwrapErr()`                  | `E`                                              | error, or throws `UnwrapError`          |
| `toJSON()`                     | `ResultJSON<T, E>`                               | plain form                              |
| `[Symbol.iterator]()`          | generator                                        | enables `yield*` in `Result.gen`        |

Properties: `Ok#value`, `Err#error` (after narrowing).

## `Result` namespace

| Namespace                                 | Standalone     | Description                                      |
| ----------------------------------------- | -------------- | ------------------------------------------------ |
| `Result.ok` / `Result.err`                | `ok` / `err`   | the constructors                                 |
| `Result.gen(function* () {…})`            | `gen`          | do-notation; see [Generators](/guide/generators) |
| `Result.genAsync(async function* () {…})` | `genAsync`     | async do-notation                                |
| `Result.all(tuple \| iterable \| record)` | `all`          | first `Err`, or all values in the input's shape  |
| `Result.try(f, onThrow?)`                 | `tryCatch`     | run a throwing function                          |
| `Result.fromAsync(f, onReject?)`          | `fromAsync`    | run an async function; never rejects             |
| `Result.wrap(fn, onThrow?)`               | `wrap`         | lift a throwing function                         |
| `Result.wrapAsync(fn, onReject?)`         | `wrapAsync`    | lift an async function                           |
| `Result.matchTag(error, handlers)`        | `matchTag`     | exhaustive match on a tagged union               |
| `Result.isTagged(value, tag)`             | `isTagged`     | type guard for one tag                           |
| `Result.is(value)`                        | `isResult`     | `value` is an `Ok` or `Err` (brand-based)        |
| `Result.isJSON(value)`                    | `isResultJSON` | `value` has the `ResultJSON` shape               |
| `Result.fromJSON(json)`                   | `fromJSON`     | rebuild a `Result`; `TypeError` if malformed     |

## `ResultPromise`

`class ResultPromise<T, E> extends Promise<Result<T, E>>`: the Result methods on a promise. See [Async chaining](/guide/async).

| Member                                          | Returns                                             |
| ----------------------------------------------- | --------------------------------------------------- |
| `ResultPromise.from(resultOrPromise)`           | `ResultPromise<T, E>`                               |
| `map(f)` / `mapErr(f)`                          | `ResultPromise`; `f` may be async                   |
| `andThen(f)` / `orElse(f)` / `catchTag(tag, f)` | `ResultPromise`; `f` may return a `Promise<Result>` |
| `inspect(f)` / `inspectErr(f)`                  | `ResultPromise<T, E>`                               |
| `match({ ok, err })`                            | `Promise<A \| B>`                                   |
| `unwrap()` / `unwrapOr(x)` / `unwrapOrElse(f)`  | `Promise<T>` / `Promise<T \| U>`                    |

## `taggedBy(key)`

Returns `{ isTagged, matchTag, catchTag }` reading `key` instead of `type`; `catchTag(result, tag, f)` is a function. See [Tagged errors](/guide/tagged-errors#taggedby).

## Standalone exports

| Export                                             | Description                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `assertOk(r, message?)` / `assertErr(r, message?)` | assertion functions; throw `UnwrapError`, narrow afterwards              |
| `UnwrapError`                                      | thrown by `unwrap`, `expect`, `unwrapErr`, `assert*`; payload in `cause` |
| `Ok`, `Err`                                        | the classes (`instanceof` works across package copies)                   |

## Types

| Type                                   | Description                                                          |
| -------------------------------------- | -------------------------------------------------------------------- |
| `Result<T, E = Error>`                 | `Ok<T, E> \| Err<T, E>`                                              |
| `AsyncResult<T, E = Error>`            | `Promise<Result<T, E>>`                                              |
| `ResultJSON<T, E>`                     | `{ ok: true; value: T } \| { ok: false; error: E }`                  |
| `OkOf<X>` / `ErrOf<X>`                 | value / error type of a result, promise or function                  |
| `TagOf<E, Key?>` / `ByTag<E, K, Key?>` | tag literals of a union / member by tag (`Key` defaults to `'type'`) |

See [Type utilities](./types) for examples.
