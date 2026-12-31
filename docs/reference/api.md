---
description: 'Every export of result-ts: constructors, methods, the Result namespace, ResultPromise, taggedBy, error messages and types, with the version each was added in.'
---

# API

```ts
import {
  assertErr,
  assertOk,
  Err,
  err,
  gen,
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
import { map, use } from '@nandordudas/result-ts/mini' // and the others listed below
```

Every member of the `Result` namespace is also a standalone export (`Result.gen` is `gen`, `Result.try` is `tryCatch`). Both forms are the same functions; standalone imports let a bundler drop what you do not use.

Everything here is available since 1.0, unless a line says otherwise. See the [release history](./releases) for fixes and upgrade notes.

## Constructors

| Signature                                         | Description                     |
| ------------------------------------------------- | ------------------------------- |
| `ok<E = never>(): Result<void, E>`                | success without a value         |
| `ok<T, E = never>(value: T): Result<T, E>`        | success                         |
| `err<const E, T = never>(error: E): Result<T, E>` | failure; literal types are kept |

The second type parameter is rarely needed: `never` is assignable to any annotated return type. Spell it out only for an un-annotated variable that is reassigned later, e.g. `let r = ok<number, ParseError>(0)`.

## Methods (on `Ok` and `Err`)

| Method                         | Returns                                 | Description                             |
| ------------------------------ | --------------------------------------- | --------------------------------------- |
| `ok`                           | `true` / `false`                        | discriminant; `if (r.ok)` narrows       |
| `isOk()` / `isErr()`           | type guard                              | narrows to `Ok` / `Err`                 |
| `map(f)`                       | `Result<U, E>`                          | transform the value                     |
| `mapErr(f)`                    | `Result<T, F>`                          | transform the error                     |
| `andThen(f)`                   | `Result<U, E \| F>`                     | chain a step that can fail              |
| `orElse(f)`                    | `Result<T \| U, F>`                     | recover from an `Err`                   |
| `catchTag(tag, f)`             | `Result<T \| U, WithoutTag<E, K> \| F>` | recover one tagged variant              |
| `inspect(f)` / `inspectErr(f)` | same instance                           | side effect on value / error            |
| `match({ ok, err })`           | `A \| B`                                | handle both cases                       |
| `unwrapOr(fallback)`           | `T \| U`                                | value or fallback                       |
| `unwrapOrElse(f)`              | `T \| U`                                | value or computed fallback              |
| `unwrap()`                     | `T`                                     | value, or throws `UnwrapError`          |
| `expect(message)`              | `T`                                     | value, or throws `UnwrapError(message)` |
| `unwrapErr()`                  | `E`                                     | error, or throws `UnwrapError`          |
| `toJSON()`                     | `ResultJSON<T, E>`                      | plain form                              |
| `[Symbol.iterator]()`          | generator                               | enables `yield*` in `Result.gen`        |

Properties: `Ok#value`, `Err#error` (after narrowing). Results are immutable: nothing is mutated, and a method that passes a result through unchanged (`map` on an `Err`, `mapErr` on an `Ok`, `inspect`, …) returns the same instance instead of a copy. No method catches: a callback that throws propagates.

### Unions of results {#unions}

A function without a return type that returns `ok(…)` in one branch and `err(…)` in others has a union of results as its type. **Since 1.10** `catchTag`, `assertOk`, `assertErr`, `all` with an iterable, `fromJSON` and the `catchTag` of `taggedBy` take such a union as it is; before that, [annotate the function](/guide/creating#annotate-exported-functions).

## `Result` namespace

| Namespace                                 | Standalone      | Description                                                                                                                                      |
| ----------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Result.ok` / `Result.err`                | `ok` / `err`    | the constructors                                                                                                                                 |
| `Result.gen(function* () {…})`            | `gen`           | do-notation; see [Generators](/guide/generators). **Since 1.9** `gen(this, body)` sets the [`this`](/guide/generators#this) of the body          |
| `Result.genAsync(async function* () {…})` | `genAsync`      | async do-notation. **Since 1.9** also `genAsync(this, body)`                                                                                     |
| `Result.all(tuple \| iterable \| record)` | `all`           | first `Err`, or all values in the input's shape                                                                                                  |
| `Result.try(f, onThrow?)`                 | `tryCatch`      | run a throwing function                                                                                                                          |
| `Result.rollbackOnErr(run, body)`         | `rollbackOnErr` | [run a transaction](#rollbackonerr) that an `Err` rolls back. **Since 1.6**                                                                      |
| `Result.fromAsync(f, onReject?)`          | `fromAsync`     | run an async function; never rejects                                                                                                             |
| `Result.wrap(fn, onThrow?)`               | `wrap`          | lift a throwing function; keeps parameters and `this`                                                                                            |
| `Result.wrapAsync(fn, onReject?)`         | `wrapAsync`     | lift an async function                                                                                                                           |
| `Result.matchTag(error, handlers)`        | `matchTag`      | exhaustive match; `TypeError` if a tag has no own handler at runtime. **Since 1.8** a handler for a tag the error cannot have is a compile error |
| `Result.isTagged(value, tag)`             | `isTagged`      | type guard for one tag                                                                                                                           |
| `Result.is(value)`                        | `isResult`      | `value` is an `Ok` or `Err` (brand-based; identifies, does not authenticate)                                                                     |
| `Result.isJSON(value)`                    | `isResultJSON`  | `value` has the `ResultJSON` shape                                                                                                               |
| `Result.fromJSON(json)`                   | `fromJSON`      | rebuild a `Result`; `TypeError` if malformed                                                                                                     |
| `Result.setMessages(messages)`            | `setMessages`   | set the [texts of the library's errors](#error-messages). **Since 1.4**                                                                          |

The standalone forms `gen`, `genAsync`, `all`, `tryCatch`, `fromAsync`, `wrap`, `wrapAsync`, `isResult` and `fromJSON` are **since 1.2**; before that, use the namespace. The others are as old as their namespace form. Your editor shows the version of every export too (`@since`).

`gen` / `genAsync` throw an `Error` (not an `Err`) when a `finally` block uses `yield*` on an `Err` while the body is being closed: a bug in the calling code. The error that ended the body is in `cause`.

### `rollbackOnErr`

**Since 1.6.** Database drivers roll a transaction back when its callback throws. A returned `Err` is not a throw: it would commit what was written before it. `rollbackOnErr(run, body)` commits on `Ok`, rolls back on `Err`, and resolves to the `Result` of `body`:

```ts
const inTransaction = <T, E>(body: (trx: Transaction<Database>) => AsyncResult<T, E>) =>
  rollbackOnErr(callback => db.transaction().execute(callback), body)
```

- `run` starts the transaction with the callback it gets, and returns its promise. Write such a wrapper once per project; when you call `rollbackOnErr` directly, annotate the parameter of `body`.
- The driver must **await the promise of the callback** before it commits. Synchronous transactions of SQLite do not (expo-sqlite, bun:sqlite, sql.js, also through Drizzle): the writes stay in the database although you get the `Err`, even if `body` is synchronous. better-sqlite3 throws for an async callback. Use the driver's own transaction there, and throw inside it to roll back.
- **On Postgres, a failed statement aborts the transaction**, also when the body catches the error. An `Ok` after it commits nothing, and some drivers do not report that. Return an `Err`, or run a statement that may fail in a nested transaction or with `ON CONFLICT`.
- Only an `Err` becomes the result. If the body throws, or the driver, the commit or the rollback fails, the promise rejects with that error. Wrap the call in `fromAsync` to get it as an `Err`, as the [Kysely](/recipes/kysely) and [Drizzle](/recipes/drizzle) recipes do.
- The driver must rethrow the **same error object** that the callback threw. If it wraps the error in one of its own, the promise rejects with that wrapper instead of resolving to the `Err`; the transaction is rolled back either way.
- When a driver runs the callback again to retry, the last attempt counts. If the driver gives up with the error of an earlier attempt, the promise rejects with that error. An `Err` ends the transaction without a retry: let an error that the driver retries (a `TransientTransactionError` of MongoDB, a serialization failure of Postgres) throw inside the body, and turn it into an `Err` outside, with `fromAsync` around `rollbackOnErr`.
- If `run` resolves before the callback, or the last attempt of it, has finished, the promise rejects with an `Error` (**since 1.7**): `run` did not return the transaction's promise, or a mock never called the callback.
- Where a write must survive a failure, such as revoking a stolen token, use the driver's transaction directly and return the `Err` from it.

## `ResultPromise`

**Since 1.2.** `class ResultPromise<T, E> extends Promise<Result<T, E>>`: the Result methods on a promise. See [Async chaining](/guide/async).

| Member                                          | Returns                                                         |
| ----------------------------------------------- | --------------------------------------------------------------- |
| `ResultPromise.from(resultOrPromise)`           | `ResultPromise<T, E>`; returned as is if it already is one      |
| `map(f)` / `mapErr(f)`                          | `ResultPromise`; `f` may be async                               |
| `andThen(f)` / `orElse(f)` / `catchTag(tag, f)` | `ResultPromise`; `f` may return a `Result` or `Promise<Result>` |
| `inspect(f)` / `inspectErr(f)`                  | `ResultPromise<T, E>`; waits for `f`, which may be async        |
| `match({ ok, err })`                            | `Promise<A \| B>`                                               |
| `unwrap()`                                      | `Promise<T>`; rejects with `UnwrapError` on `Err`               |
| `expect(message)`                               | like `unwrap()`, with your own message. **Since 1.8**           |
| `unwrapOr(x)` / `unwrapOrElse(f)`               | `Promise<T \| Awaited<U>>`                                      |
| `then` / `catch` / `finally`                    | a plain `Promise` (the callbacks may return anything)           |

Not on `ResultPromise`: `ok`, `isOk` / `isErr`, `unwrapErr`, `toJSON` and `yield*`. `await` it first; the awaited value is a normal `Result`.

## `taggedBy(key)`

**Since 1.2.** Returns the tag helpers for unions discriminated by `key` instead of `type`. See [Tagged errors](/guide/tagged-errors#taggedby).

| Member                      | Same as                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------- |
| `isTagged(value, tag)`      | `Result.isTagged`, reading `value[key]`                                            |
| `matchTag(error, handlers)` | `Result.matchTag`, exhaustive over `error[key]`                                    |
| `catchTag(result, tag, f)`  | the `catchTag` method, as a function: `Result<T \| U, WithoutTag<E, K, Key> \| F>` |

Call `taggedBy` once per key at module level and reuse the returned object.

## Standalone exports

| Export                                             | Description                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `assertOk(r, message?)` / `assertErr(r, message?)` | assertion functions; throw `UnwrapError`, narrow afterwards                                         |
| `UnwrapError`                                      | thrown by `unwrap`, `expect`, `unwrapErr`, `assert*`; payload in `cause`, `name` is `'UnwrapError'` |
| `Ok`, `Err`                                        | the classes (`instanceof` works across package copies); prefer `ok()` / `err()` over `new`          |

## Error messages

The errors the library throws show a key, such as `result-ts:unwrap`, until you set texts for them. See [Error messages](/guide/messages) for what each key means.

| Export                     | Description                                                                                                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setMessages(messages)`    | **Since 1.4.** Sets the texts, for every copy of the package. Each call replaces all of them: `setMessages({})` goes back to keys.                                                                              |
| `Messages` (type)          | **Since 1.4.** One text per [error key](/guide/messages#keys). A text is a string or a function that returns one. Only `matchTag` receives something: the tag, or `{tag}` in a string.                          |
| `defineMessages(messages)` | **Since 1.5**, from `@nandordudas/result-ts/messages`. Returns the set it is given. A missing or empty text or a misspelled key is a compile error; at runtime a `TypeError` names the missing and empty texts. |
| `unwrap`, `unwrapErr`, …   | from `@nandordudas/result-ts/messages`: the English texts, one export per key. `setMessages(await import('@nandordudas/result-ts/messages'))` turns them on.                                                    |

## Mini

**Since 1.11**, from `@nandordudas/result-ts/mini`. Results are plain objects and every helper is a function. [The mini entry](/guide/mini) says when to use it and what it leaves out.

| Export                                                          | Description                                                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `ok(value?)`, `err(error)`                                      | **Since 1.11.** `{ ok: true, value }` and `{ ok: false, error }`; literal error types are kept      |
| `map(r, f)`, `mapErr(r, f)`, `andThen(r, f)`                    | **Since 1.11.** transform the value, transform the error, chain a step that can fail                |
| `unwrapOr(r, fallback)`                                         | **Since 1.11.** the value, or the fallback                                                          |
| `all(results)`                                                  | **Since 1.11.** all values of an array or a tuple, or the first `Err`                               |
| `tryCatch(f, onThrow)`, `fromAsync(f, onThrow)`                 | **Since 1.11.** wrap code that throws or rejects; `onThrow` is required                             |
| `matchTag(error, handlers)`                                     | **Since 1.11.** exhaustive over `error.type`, as in the main entry                                  |
| `gen(body)`, `genAsync(body)`, `use(r)`                         | **Since 1.11.** do-notation: `yield* use(r)` instead of `yield* r`                                  |
| `Result<T, E = Error>`, `Ok<T>`, `Err<E>` (types)               | **Since 1.11.** the plain objects; `Result<T, E>` has the shape of `ResultJSON<T, E>`               |
| `AsyncResult<T, E>`, `AnyResult`, `OkOf<R>`, `ErrOf<R>` (types) | **Since 1.11.** as in the main entry; `OkOf` and `ErrOf` take a result, not a promise or a function |

## Types

| Type                                   | Description                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| `Result<T, E = Error>`                 | `Ok<T, E> \| Err<T, E>`                                                             |
| `AsyncResult<T, E = Error>`            | `Promise<Result<T, E>>`                                                             |
| `ResultJSON<T, E>`                     | `{ ok: true; value: T } \| { ok: false; error: E }`                                 |
| `OkOf<X>` / `ErrOf<X>`                 | value / error type of a result, promise or function                                 |
| `TagOf<E, Key?>` / `ByTag<E, K, Key?>` | tag literals of a union / member by tag. `Key` (**since 1.2**) defaults to `'type'` |
| `WithoutTag<E, K, Key?>`               | **Since 1.5.** The other members: what `catchTag` leaves in the error type          |
| `TagHandlers<E, R?, Key?>`             | **Since 1.5.** One handler per tag, each returning `R`: what `matchTag` takes       |
| `AnyResult`                            | **Since 1.5.** `Result<unknown, unknown>`, a constraint for generic code            |
| `TaggedBy<Key>`                        | **Since 1.5.** What `taggedBy(key)` returns                                         |

See [Type utilities](./types) for examples.
