---
name: result-ts
description: Applies the @nandordudas/result-ts library (typed Result<T, E>, Ok/Err, Result.gen). Use when writing or reviewing TypeScript that returns, chains or handles a Result; when converting try/catch or promise-rejecting code to Result; when designing a function's error types; or when a Result crosses JSON, worker, HTTP or UI boundaries.
license: MIT
compatibility: Requires @nandordudas/result-ts 1.5 or later and TypeScript 5.8 or later in strict mode. Runs on Node.js 22+ and ES2022 browsers.
metadata:
  author: Nandor Dudas
  version: '2026.12.28'
---

# result-ts

`@nandordudas/result-ts` puts failures in the type. Two leading words decide every choice:

- **Expected failure**: something a caller can act on (invalid input, not found, conflict, timeout). Return `err({ type: '…', … })`.
- **Defect**: a bug or broken invariant. `throw`. The library never catches it (`Result.gen`, combinators and `catchTag` let it propagate).

Reach for the references when the task needs them:

- [references/api.md](references/api.md): every export with its signature. Read before using a method you have not used in this session.
- [references/migration.md](references/migration.md): converting existing throwing or promise-rejecting code.
- [references/recipes.md](references/recipes.md): HTTP, database transactions (Drizzle, Kysely, `await using`), files, Zod / Valibot, Web Workers, React, Vue, jQuery.

## Writing a function that can fail

1. **List the expected failures.** Each becomes a tagged plain object with a literal `type`:
   `type FindError = { type: 'NotFound'; id: string } | { type: 'Forbidden' }`.
   Use plain objects. An `Error` instance costs a stack trace each time and serializes to `{}`.
2. **Annotate the return type** of exported functions: `Result<T, E>` or `AsyncResult<T, E>`. `err({ type: 'NotFound', id })` keeps literal types without `as const`, and so do error mappers.
3. **Compose:**
   - 3+ dependent steps, conditions between steps, or resources → `Result.gen(function* () { const a = yield* stepA(); …; return ok(x) })`; async → `Result.genAsync(async function* () { const a = yield* await stepA() })`.
   - 1–2 steps → `.andThen` / `.map` / `.mapErr`.
   - An async pipeline where each step uses the previous value → `ResultPromise.from(getUser(id)).andThen(u => getTeam(u.teamId)).map(t => t.name)`.
   - Independent results → `Result.all([…])` or `Result.all({ … })` (first `Err` wins).
   - Early return with a different success type → `if (!r.ok) return err(r.error)`. Returning the narrowed `r` itself does not typecheck.
4. **Prefer a platform function that does not throw** (`URL.parse(raw)` returns `null`: `url ? ok(url) : err(…)`). **Otherwise wrap throwing code once, at the edge**: `Result.try`, `Result.fromAsync`, `Result.wrap`, `Result.wrapAsync`, always with a mapper to a tagged error: `cause => ({ type: 'Network', cause })`. Inside your own code, return `err` directly.
5. **Resources**: declare them with `using` / `await using` inside the `gen` body. An `Err` closes the generator, so they are disposed in reverse order before the `Err` is returned. For several acquisitions that can each fail, use `DisposableStack` plus `stack.move()` on success. For cleanup without a disposable object, `stack.defer(() => …)`.

Done when: every expected failure is a tagged variant in the error type, no `throw` remains on an expected path, no `try` / `catch` wraps code that returns a Result, and the project's typecheck passes.

## Handling a Result

- Narrow with `if (r.ok)` / `r.isErr()`, then read `r.value` / `r.error`.
- One expression for both cases: `r.match({ ok: v => …, err: e => … })`.
- Per variant: `Result.matchTag(e, { NotFound: e => …, Forbidden: () => … })`. It is exhaustive, so a new variant breaks the build at every handler; prefer it over `switch`. For texts a user reads, keep one `TagHandlers<AppError, string>` object per language and pass it to `matchTag`.
- Recover one variant: `r.catchTag('NotFound', () => ok(fallback))`. The tag disappears from the error type.
- Derive types from implementations: `ErrOf<typeof fn>`, `OkOf<typeof fn>`.
- `unwrap()` / `expect(msg)` / `assertOk(r)` only in tests or for proven invariants. They throw `UnwrapError` with the payload as `cause`.

## Boundaries

- **JSON, workers, `postMessage`, HTTP**: send `r.toJSON()`; on receipt check `Result.isJSON(x)`, then `Result.fromJSON(x)`. Validate the payload fields when the sender is untrusted.
- **Never send an internal error to a client as is**: `toJSON()` includes a `cause` (driver errors carry table, constraint and row data). `mapErr` it to a public variant first, and log the original server-side.
- **HTTP controllers / UI**: `r.match({ ok: …, err: e => Result.matchTag(e, { … }) })` turns each variant into a status code or a message.
- **Libraries that expect a rejecting promise** (TanStack Query, SWR): convert at the edge with `.then(r => r.unwrap())`, or keep the Result as the data and `match` on it.
- **Logging**: log `r.error` (a tagged object), not a Result holding an `Error`.

## Review checklist

When reviewing code that uses the library, check each item:

- [ ] Expected failures are `err(…)` with a literal `type`; defects still throw.
- [ ] No call drops its Result (`await save()` alone loses the Err; no tool reports it). In a `gen` body: `yield* await save()`.
- [ ] Exported functions annotate `Result` / `AsyncResult` return types.
- [ ] No `try` / `catch` around code that already returns a Result; no rejected promises on expected paths.
- [ ] Handlers use `matchTag` (exhaustive), not `switch` with a `default` that hides new variants.
- [ ] Resources inside `Result.gen` use `using` / `await using`; no `yield*` inside `finally`.
- [ ] `unwrap` / `expect` appear only in tests or at proven invariants.
- [ ] Values crossing JSON / worker boundaries use `toJSON` → `isJSON` → `fromJSON`.
- [ ] Errors sent to clients are mapped to a public shape; no `cause` reaches an HTTP response.

## Gotchas

- `yield*` on an `Err` inside a `finally` block of a `gen` body makes `gen` throw (a cleanup cannot stop halfway) or, after a `return` or a `throw` in the body, silently replaces the outcome. Put cleanup in `using` declarations.
- A `gen` body in a class method has its own `this`: pass it first (since 1.9), `Result.gen(this, function* () {…})`, also for `genAsync`.
- An overloaded function passed to `Result.wrap` / `wrapAsync` keeps only its last overload (`readFile` gives `string | Buffer`), and `JSON.parse` returns `any`. Wrap a typed arrow: `Result.wrap((text: string): unknown => JSON.parse(text))`.
- An error whose message is a key, such as `result-ts:unwrap`, comes from the library: the key names the call, `cause` has the payload. Texts are opt-in ([references/api.md](references/api.md), Error messages).
- Assertion functions narrow only when called by name (`assertOk(r)`); through an untyped object they are TS2775.
- `matchTag`, `catchTag` and `isTagged` read the `type` field. For `_tag` / `kind` unions use `taggedBy('_tag')`.
- Bundle size: import `gen`, `all`, `fromAsync` … directly; the `Result` namespace object pulls in every helper.
- Performance: `andThen` / early returns cost a few ns per call and beat throw/catch once a few percent of calls fail; `Result.gen` adds ~280 ns per call. Use `gen` for clarity, `andThen` or early returns in hot loops.
