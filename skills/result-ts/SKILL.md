---
name: result-ts
description: Typed errors in TypeScript with @nandordudas/result-ts (Result<T, E>, Ok / Err, Result.gen). Use when writing, reviewing or debugging code that returns or handles a Result; when replacing try/catch or rejected promises; when designing a function's error types; or when a Result crosses a JSON, worker, HTTP or UI boundary.
license: MIT
compatibility: Requires @nandordudas/result-ts 1.5 or later and TypeScript 5.8 or later in strict mode. Runs on Node.js 22+ and ES2022 browsers.
metadata:
  author: Nandor Dudas
  version: '2026.12.29'
---

# result-ts

One question decides everything: **could the caller do something about it?**

- **Yes: an expected failure** (invalid input, not found, conflict, declined, timeout). Return `err({ type: '…', … })`, so it is visible in the signature.
- **No: a defect** (a bug, a broken invariant). `throw`, so it stays loud. The library never catches it: `Result.gen`, the combinators and `catchTag` let it through.

## Hard rules

1. **Errors are tagged plain objects** with a literal `type`. An `Error` instance costs a stack trace and serializes to `{}`. If the codebase already discriminates by `_tag` or `kind`, keep that and use `taggedBy('_tag')`.
2. **Throwing code is wrapped once, at the edge**, where your code calls someone else's. Inside, return `err` directly.
3. **A mapper names what it recognizes and rethrows the rest** (`throw cause`). A catch-all turns your typo into a "network error". It fits only a call where every throw is that one failure.
4. **Every Result is looked at**: handled, returned or yielded. `await save()` on its own line loses the Err, and no tool reports it.
5. **Internal errors stay inside.** `mapErr` to a public shape before a client sees one: `cause` carries table names and row data.
6. **`unwrap` / `expect` / `assertOk` are for tests, proven invariants**, and handing over to code that wants an exception.

## Where to go

| Task                                                           | Read                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------- |
| Write or change a function that can fail                       | this page                                                      |
| Convert code that throws or rejects                            | [references/migration.md](references/migration.md)             |
| Review code that uses the library                              | [references/review.md](references/review.md)                   |
| A compile error, `Ok(Promise)`, a `result-ts:…` message        | [references/troubleshooting.md](references/troubleshooting.md) |
| A method you have not used in this session                     | [references/api.md](references/api.md)                         |
| HTTP, database, files, validation, workers, React, Vue, jQuery | [references/recipes.md](references/recipes.md)                 |

"Since x.y" in these files is a version of the library: compare it with the installed one (`node_modules/@nandordudas/result-ts/package.json`) before you use the feature.

## Writing a function that can fail

**The error type is the design.** Get it right and the body follows.

1. **List every way it can fail**, callees included, and ask the question above about each. The expected ones become the union; give each variant the fields its handler needs.

   ```ts
   type FindError = { type: 'NotFound'; id: string } | { type: 'Forbidden' }
   ```

2. **Annotate the return type** of an exported function: `Result<T, E>` or `AsyncResult<T, E>`. A new failure then shows up in review as a changed signature. `err({ type: 'NotFound', id })` keeps its literal types without `as const`.
3. **Wrap the edges.** First look for a function that does not throw (`URL.parse(raw)` returns `null`). Otherwise:

   | The call          | Once               | As a reusable function |
   | ----------------- | ------------------ | ---------------------- |
   | throws            | `Result.try`       | `Result.wrap`          |
   | returns a promise | `Result.fromAsync` | `Result.wrapAsync`     |

   ```ts
   const user = await Result.fromAsync(
     () => api.getUser(id),
     cause => {
       if (cause instanceof HttpError && cause.status === 404) return { type: 'NotFound', id }
       throw cause // not expected: a defect stays loud
     },
   )
   ```

4. **Compose** with the plainest form that fits:

   | Shape                                                    | Write                                                                       |
   | -------------------------------------------------------- | --------------------------------------------------------------------------- |
   | 1–2 steps                                                | `.map` / `.andThen` / `.mapErr`                                             |
   | 3 or more dependent steps, conditions between, resources | `Result.gen(function* () { const a = yield* stepA(); …; return ok(x) })`    |
   | the same, async                                          | `Result.genAsync(async function* () { const a = yield* await stepA(); … })` |
   | an async pipeline, each step using the previous value    | `ResultPromise.from(getUser(id)).andThen(u => getTeam(u.teamId))`           |
   | independent results                                      | `Result.all([…])` or `Result.all({ … })`: the first Err wins                |
   | an early return                                          | `if (!r.ok) return err(r.error)` (`return r` has the old success type)      |

5. **Resources** go in `using` / `await using` inside the `gen` body: an Err disposes them in reverse order before it is returned. Several acquisitions that can each fail: a `DisposableStack`, and `stack.move()` on success.

**Done when** every expected failure from step 1 is a variant in the signature, no `throw` is left on an expected path, no `try` / `catch` surrounds code that returns a Result, and the project's typecheck passes.

## Handling a Result

| You want                          | Write                                                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| to branch                         | `if (r.ok)`, then `r.value` / `r.error`                                                                    |
| one value from both cases         | `r.match({ ok: v => …, err: e => … })`                                                                     |
| a case per variant                | `Result.matchTag(e, { NotFound: e => …, Forbidden: () => … })`: a new variant breaks the build at each one |
| to recover from one variant       | `r.catchTag('NotFound', () => ok(fallback))`: the tag leaves the type                                      |
| a table of texts, per language    | `TagHandlers<AppError, string>`, passed to `matchTag`                                                      |
| the types of an existing function | `OkOf<typeof fn>`, `ErrOf<typeof fn>`                                                                      |

## Crossing a boundary

- **JSON, workers, `postMessage`**: send `r.toJSON()`; on arrival check `Result.isJSON(x)`, then `Result.fromJSON(x)`. It checks the envelope only, so validate the payload of a sender you do not trust.
- **HTTP responses**: `mapErr` to the public shape, log the original on the server, then `match` + `matchTag` to a status code.
- **Libraries that want a rejecting promise** (TanStack Query, SWR): `.then(r => r.unwrap())` at the edge, or keep the Result as the data.

## Traps that compile

- **The sync helpers do not await.** `Result.try(async …)` and `r.map(async …)` give an `Ok` holding a promise, and its rejection escapes. Use `Result.fromAsync` and `ResultPromise.from(r).map(async …)`.
- **`yield*` in a `finally` block** makes `gen` throw, or silently replaces the outcome. Clean up with `using`, or `stack.defer(() => …)`.
- **`@wrap` as a decorator** on a method that returns `void` or `unknown` loses the Err. Write a field: `readonly save = Result.wrap((text: string) => {…}, mapper)`.
- **An overloaded function in `wrap` / `wrapAsync`** keeps its last overload only (`readFile` gives `string | Buffer`), and `JSON.parse` stays `any`. Wrap a typed arrow: `Result.wrap((text: string): unknown => JSON.parse(text))`.
- **Hot loops**: an inline `Result.gen` body costs ~300 ns per call, `andThen` and early returns a few. Use those there, or declare the generator once and pass its input as `this` (since 1.9): `Result.gen(raw, sum)`.
- **Bundle size**: import `gen`, `all`, `fromAsync` … by name; the `Result` object pulls in every helper.
