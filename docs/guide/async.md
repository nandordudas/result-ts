# Async chaining

A function that returns `AsyncResult<T, E>` gives you a `Promise<Result<T, E>>`. Chaining two of them needs an `await` per step:

<<< @/snippets/async.ts#before

## `ResultPromise`

`ResultPromise.from(promise)` puts the Result methods on the promise itself, so the steps chain directly:

<<< @/snippets/async.ts#chain{2,3}

- Callbacks may return a value or a promise: `andThen` takes a step returning `Result` or `Promise<Result>`, `map` may be `async`, and `inspect` / `inspectErr` wait for an `async` callback. For work that must not delay or fail the chain, do not return its promise, and handle its errors: `.inspect(v => void track(v).catch(console.error))`.
- Error types accumulate exactly as with the [sync methods](./transforming).
- `match`, `unwrap`, `unwrapOr` and `unwrapOrElse` return a plain `Promise` of the value. `expect`, `unwrapErr`, `toJSON` and the `ok` / `isOk()` checks are not on `ResultPromise`: `await` it first.
- Nothing is caught: a callback that throws rejects the promise, like a `throw` in [`Result.gen`](./generators).

## It is a real Promise

<<< @/snippets/async.ts#boundary

`ResultPromise` extends `Promise<Result<T, E>>`, so it fits every `AsyncResult` annotation and works with `await`, `Promise.all` and `yield* await` inside `Result.genAsync`. `then`, `catch` and `finally` return plain promises.

## Chain or generator?

| Use                                                     | When                                                    |
| ------------------------------------------------------- | ------------------------------------------------------- |
| `ResultPromise` chain                                   | a pipeline of 2–4 steps, each using the previous value  |
| [`Result.genAsync`](./generators#async-result-genasync) | several values used together, conditions, `await using` |
| `await` + `if (!r.ok)`                                  | hot paths: no extra promise per step                    |

Each chained step adds one promise (a few microtask ticks), which is noise next to the I/O it waits for.

::: tip Bundle size
`ResultPromise` is a separate export of about 0.2 kB gzip. Bundlers drop it when you do not import it.
:::
