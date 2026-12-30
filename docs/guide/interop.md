---
description: 'Wrap code that throws or rejects once, at the edge: Result.try, fromAsync, wrap and wrapAsync, with typed errors.'
---

# Wrapping throwing code

Most APIs throw or reject. Convert them **once, at the edge**, and map the unknown thrown value to a tagged error.

::: tip See it step by step
The [visual walkthrough](./walkthrough) animates `Result.try` and `Result.fromAsync` on `JSON.parse`, running the library on inputs you pick.
:::

## `Result.try` - synchronous

<<< @/snippets/interop.ts#try{5}

Without a mapper the error type is `Error`: `Error` instances are kept (from other realms too, where the runtime has `Error.isError`); any other thrown value is wrapped in an `Error` with the original as `cause` (message `String(value)`, or the [key](./messages#keys) `result-ts:nonError` if it cannot be stringified, so the default mapper itself never throws).

## `Result.fromAsync` - promises

<<< @/snippets/interop.ts#fromAsync

The returned promise **never rejects** (unless the mapper itself throws, see below). A synchronous throw before the first `await` inside the function is caught too. To chain further async steps on it without an `await` each, wrap it in [`ResultPromise.from`](./async).

::: warning `Result.try` does not await
`Result.try` is synchronous. Given an async function it returns `Ok(promise)`, and a later rejection escapes untyped:

<<< @/snippets/interop.ts#async-pitfall

Use `fromAsync` / `wrapAsync` for anything that returns a promise.
:::

::: warning The mapper is not awaited
An async mapper gives an `Err` that holds a promise, and only the type says so. The `mapErr` of a [`ResultPromise`](./async) does wait for its callback:

<<< @/snippets/interop.ts#async-mapper

The same goes for the mapper of `wrapAsync`.
:::

## Mapping only what you expect

A mapper that turns **every** thrown value into one `Err` also converts bugs into "expected" failures. Map the causes you recognize and rethrow the rest:

<<< @/snippets/interop.ts#rethrow{16,17}

A mapper that throws makes `Result.try` throw and `fromAsync` reject, so defects keep surfacing as exceptions, exactly as they would without the wrapper.

## `Result.wrap` / `wrapAsync` - lift a function once

<<< @/snippets/interop.ts#wrap{2}

The wrapped function keeps its parameter list and forwards `this`, so it is a drop-in replacement, also for methods: `client.safeQuery = Result.wrapAsync(client.query)` still calls `query` with `this === client`. **Since 1.9** the type keeps a declared `this` too: if `query` is declared as `query(this: Client, …)`, calling the wrapped function without a client does not compile.

::: warning Overloaded functions
Only the last overload survives: `Result.wrapAsync(readFile)` returns `string | Buffer`, whatever you pass. Wrap an arrow to choose the signature: `(path: string) => readFile(path, 'utf8')`. The arrow around `JSON.parse` above does the same for its `any`, which becomes `unknown`. Generic functions stay generic.
:::

### Methods of a class {#wrap-method}

Write a method that should return a Result as a field. It can use `this`, and callers see the Result in its type:

<<< @/snippets/interop.ts#wrap-method{4}

Each instance gets its own function, and a subclass cannot call it with `super.save()`.

::: warning Not as a decorator
TypeScript also accepts `@wrap` above a method, but the method keeps its old type. If that is `void` or `unknown`, callers never learn about the `Err`. The [decorators recipe](/recipes/decorators#throwing-method) shows it.
:::

## Where to convert

```ts
// ✅ at the boundary, with a precise tagged error
const readConfig = Result.wrapAsync(
  (path: string) => readFile(path, 'utf8'),
  cause => ({ type: 'ConfigUnreadable', cause }),
)

// ❌ in domain code: return err(...) directly instead of throwing and catching
```
