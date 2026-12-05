---
name: result-ts
description: Conventions for the result-ts `Result<T, E>` library. Use when writing or reviewing TypeScript that returns, chains or handles a `Result`; when converting throwing or promise-rejecting code to `Result`; when designing error types for a function; or when a `Result` crosses JSON, worker or HTTP boundaries.
---

# result-ts

Errors are values in the signature. The compiler makes every caller handle them. Two leading words decide everything below:

- **Expected failure**: something a caller can act on (invalid input, not found, conflict, timeout). Return `err(...)`.
- **Defect**: a bug or broken invariant. `throw`. The library never catches it (`gen`, combinators and `catchTag` all let it propagate).

API reference: the package `README.md` (API table). Runnable patterns: [`RECIPES.md`](RECIPES.md).

## Writing a function that can fail

1. List the expected failures. Each becomes a **tagged error**, a plain object with a literal `type`:
   `{ type: 'NotFound'; id: string } | { type: 'Conflict'; version: number }`.
   Use plain objects. `Error` instances cost a stack trace each, and `JSON.stringify` turns them into `{}`.
2. Annotate the return type (`Result<T, E>` or `AsyncResult<T, E>`) on exported functions. Inside, `err({ type: 'NotFound', id })` keeps literal types without `as const`.
3. Compose:
   - Sequential steps: `Result.gen(function* () { const a = yield* stepA(); ... return ok(x) })`, or `Result.genAsync(async function* () { const a = yield* await stepA() })`.
   - One transformation: `.map` / `.andThen` / `.mapErr`.
   - Independent results: `Result.all([...])` or `Result.all({ ... })` (first `Err` wins).
4. Wrap third-party throwing code at the edge: `Result.try`, `Result.fromAsync`, `Result.wrap`, `Result.wrapAsync`. Always pass the mapper to a tagged error, e.g. `(cause) => ({ type: 'Network', cause })`. Inside your own code, return `err` directly.
5. Resources: declare them with `using` / `await using` inside the `gen` body. An early `Err` closes the generator, so they are disposed in reverse order. For several acquisitions that can each fail, use `DisposableStack` plus `stack.move()` on success.

Done when: every expected failure is a tagged variant in the inferred or annotated error type, no `throw` remains on an expected path, and `pnpm typecheck` passes.

## Handling a Result

- Narrow with `if (r.ok)` / `r.isErr()`, then read `r.value` / `r.error`.
- Map each error variant to a response with `Result.matchTag(error, { NotFound: ..., Conflict: ... })`. It is exhaustive: a new variant becomes a compile error at every handler.
- Recover one variant with `r.catchTag('NotFound', e => ok(fallback))`. The handled tag disappears from the error type.
- Derive types from implementations instead of restating them: `ErrOf<typeof fn>`, `OkOf<typeof fn>`.
- `unwrap()` / `expect(msg)` / `assertOk(r)` are for tests and for proven invariants. They throw `UnwrapError` with the payload as `cause`.

## Boundaries

- **JSON / workers / postMessage:** send `r.toJSON()`. On receipt, check with `Result.isJSON(x)`, then call `Result.fromJSON(x)`. Validate the payload fields yourself when the sender is untrusted.
- **HTTP controllers:** `r.match({ ok: ..., err: e => Result.matchTag(e, {...}) })` turns each variant into a status code.
- **Logging:** log `r.error` (a tagged object), not the whole Result holding an `Error`.

## Gotchas

- `yield*` inside a `finally` block of a `gen` body makes `gen` throw (cleanup cannot be suspended). Put cleanup in `using` declarations instead.
- Overloaded or generic functions passed to `Result.wrap` lose their overloads. Wrap a typed arrow: `Result.wrap((text: string): unknown => JSON.parse(text))`.
- Assertion functions must be called directly (`assertOk(r)`). Calling one through an untyped object is TS2775.
- `instanceof Ok` works across duplicate installs (brand via `Symbol.for('result-ts.Result@1')`). Prefer `r.ok` in hot paths: it is faster than `instanceof`.
- Performance: returning `err({ type })` is 30–40× faster than throw/catch (`pnpm bench`). Use `Result.gen` for clarity; in hot loops, `andThen` or manual `if (!r.ok) return r` are ~10× faster.
