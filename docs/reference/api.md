# API

```ts
import {
  assertErr,
  assertOk,
  err,
  isResultJSON,
  isTagged,
  matchTag,
  ok,
  Result,
  UnwrapError,
  Ok,
  Err,
} from '@nandordudas/result-ts'
import type { AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagOf } from '@nandordudas/result-ts'
```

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

| Function                                  | Description                                      |
| ----------------------------------------- | ------------------------------------------------ |
| `Result.ok` / `Result.err`                | same as the constructors                         |
| `Result.gen(function* () {…})`            | do-notation; see [Generators](/guide/generators) |
| `Result.genAsync(async function* () {…})` | async do-notation                                |
| `Result.all(tuple \| iterable \| record)` | first `Err`, or all values in the input's shape  |
| `Result.try(f, onThrow?)`                 | run a throwing function                          |
| `Result.fromAsync(f, onReject?)`          | run an async function; never rejects             |
| `Result.wrap(fn, onThrow?)`               | lift a throwing function                         |
| `Result.wrapAsync(fn, onReject?)`         | lift an async function                           |
| `Result.matchTag(error, handlers)`        | exhaustive match on a tagged union               |
| `Result.isTagged(value, tag)`             | type guard for one tag                           |
| `Result.is(value)`                        | `value` is an `Ok` or `Err` (brand-based)        |
| `Result.isJSON(value)`                    | `value` has the `ResultJSON` shape               |
| `Result.fromJSON(json)`                   | rebuild a `Result`; `TypeError` if malformed     |

## Standalone exports

| Export                                             | Description                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `assertOk(r, message?)` / `assertErr(r, message?)` | assertion functions; throw `UnwrapError`, narrow afterwards              |
| `isTagged`, `matchTag`, `isResultJSON`             | same as the namespace members                                            |
| `UnwrapError`                                      | thrown by `unwrap`, `expect`, `unwrapErr`, `assert*`; payload in `cause` |
| `Ok`, `Err`                                        | the classes (`instanceof` works across package copies)                   |

## Types

| Type                        | Description                                         |
| --------------------------- | --------------------------------------------------- |
| `Result<T, E = Error>`      | `Ok<T, E> \| Err<T, E>`                             |
| `AsyncResult<T, E = Error>` | `Promise<Result<T, E>>`                             |
| `ResultJSON<T, E>`          | `{ ok: true; value: T } \| { ok: false; error: E }` |
| `OkOf<X>` / `ErrOf<X>`      | value / error type of a result, promise or function |
| `TagOf<E>` / `ByTag<E, K>`  | tag literals of a union / member by tag             |

See [Type utilities](./types) for examples.
