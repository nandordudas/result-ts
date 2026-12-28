# result-ts

[![npm](https://img.shields.io/npm/v/@nandordudas/result-ts?color=10b981)](https://www.npmjs.com/package/@nandordudas/result-ts)
[![Open on npmx.dev](https://npmx.dev/api/registry/badge/version/@nandordudas/result-ts?label=npmx.dev&color=10b981)](https://npmx.dev/package/@nandordudas/result-ts)
[![Unit Test](https://github.com/nandordudas/result-ts/actions/workflows/unit-test.yml/badge.svg)](https://github.com/nandordudas/result-ts/actions/workflows/unit-test.yml)
[![bundle size](https://img.shields.io/bundlejs/size/@nandordudas/result-ts)](https://bundlejs.com/?q=@nandordudas/result-ts)
[![Socket](https://badge.socket.dev/npm/package/@nandordudas/result-ts)](https://socket.dev/npm/package/@nandordudas/result-ts)
[![license](https://img.shields.io/github/license/nandordudas/result-ts)](./LICENSE)
[![docs](https://img.shields.io/badge/docs-nandordudas.github.io%2Fresult--ts-10b981)](https://nandordudas.github.io/result-ts/)

**[Documentation →](https://nandordudas.github.io/result-ts/)** guide, recipes with interactive diagrams, and API reference.

Typed `Result<T, E>` for TypeScript: a function returns either `Ok` with a value or `Err` with an error. Errors appear in function signatures, so the compiler makes callers handle them, and with generators the code reads like `try`/`await`. It works with `using` / `await using` for resource cleanup.

- `Ok` / `Err` classes. Methods work on a `Result` without narrowing, and `if (r.ok)` still narrows.
- `Result.gen` / `Result.genAsync`: `const x = yield* result` returns the value or exits early with the `Err`, like Rust's `?`.
- Early exit closes the generator, so `using` / `await using` resources are disposed and `finally` blocks run.
- `ResultPromise` chains async steps (`.andThen`, `.map`) without an `await` per step, and is still a `Promise<Result>`.
- Tagged errors (`{ type: "NotFound", ... }`): `catchTag` removes a handled variant from the error type; `matchTag` is an exhaustive match. `taggedBy('_tag')` for other discriminants.
- Literal types survive without `as const`: in `err({ type: 'NotFound' })` and in the error mappers of `mapErr`, `Result.try`, `fromAsync`, `wrap` and `wrapAsync`.
- Type helpers: `OkOf<typeof fn>` / `ErrOf<typeof fn>` read the types from a function, a promise or a result; `TagHandlers<E, string>` is one text per variant.
- `unwrap()` on an `Err` throws with a key as the message (`result-ts:unwrap`) and the error in `cause`. [Readable texts](https://nandordudas.github.io/result-ts/guide/messages) for this and the library's other errors are opt-in: English, or your own with `defineMessages`.
- No runtime dependencies. One ESM file for Node and browsers: 1.71 kB min+gzip in full, 0.7 kB if you import only `ok` / `err`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/result-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/result-flow-light.svg">
  <img alt="How a value becomes a handled Result: throwing code goes through Interop (Result.try, fromAsync, wrap) and your own functions return ok or err; both produce Result&lt;T, E&gt;, which flows through combinators or Result.gen (disposing using resources on early exit) to handling with match, matchTag and catchTag, or crosses JSON and worker boundaries as a plain object." src="./docs/result-flow-light.svg" width="574">
</picture>

Expected failures travel as typed `Err` values; defects keep throwing. Diagram source: [`docs/diagrams/result-flow.architecture.json`](./docs/diagrams/result-flow.architecture.json) (made with [archify](https://github.com/tt-a1i/archify)).

## Install

```sh
pnpm add @nandordudas/result-ts
```

Node.js ≥ 22 or any ES2022 browser, TypeScript ≥ 5.8 with `strict`. ESM only (`require()` works on Node ≥ 22.12). See [Compatibility](https://nandordudas.github.io/result-ts/reference/compatibility).

## Example

```ts
import { err, ok, Result } from '@nandordudas/result-ts'

type TransferError =
  | { type: 'AccountNotFound'; id: string }
  | { type: 'InsufficientFunds'; id: string; balance: number; amount: number }
  | { type: 'InvalidAmount'; amount: number }

function transfer(db: Db, { from, to, amount }: TransferRequest) {
  return Result.genAsync(async function* () {
    const valid = yield* validateAmount(amount) // Err → stop here, no transaction opened
    await using tx = await db.begin() // rolls back on any exit unless committed
    const src = yield* await tx.getAccount(from) // Err → stop here, tx disposed
    const remaining = yield* debit(src, valid)
    await tx.setBalance(src.id, remaining)
    const dst = yield* await tx.getAccount(to) // after the debit: a self-transfer nets to zero
    await tx.setBalance(dst.id, dst.balance + valid)
    await tx.commit()
    return ok({ from, to, amount: valid })
  })
}
// inferred: AsyncResult<{ from; to; amount }, TransferError>

const r = await transfer(db, { from: 'alice', to: 'bob', amount: 30 })
const message = r.match({
  ok: receipt => `sent ${receipt.amount}`,
  err: e =>
    Result.matchTag(e, {
      AccountNotFound: e => `no account ${e.id}`,
      InsufficientFunds: e => `balance ${e.balance} < ${e.amount}`,
      InvalidAmount: e => `invalid amount ${e.amount}`,
    }),
})
```

Every example in [`examples/`](examples) is covered by tests: transactions, files, HTTP, Zod / Valibot, Drizzle, Kysely, workers, Vue, React, jQuery. Walkthroughs are in the [recipes](https://nandordudas.github.io/result-ts/recipes/http), small ones in [everyday examples](https://nandordudas.github.io/result-ts/guide/everyday); every export is in the [API reference](https://nandordudas.github.io/result-ts/reference/api).

## Cost vs. benefit

Measured on a realistic handler (parse JSON, validate, compute; Node 26, Apple Silicon):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/public/charts/costs-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/public/charts/costs-light.svg">
  <img alt="Time per request at 0, 10 and 50 % invalid requests: throw / catch takes 125, 255 and 782 ns, Result andThen 130, 206 and 502 ns, Result.gen 406, 490 and 828 ns." src="./docs/public/charts/costs-light.svg" width="720">
</picture>

| Invalid requests | throw / catch | Result `andThen`   | `Result.gen`    |
| ---------------- | ------------- | ------------------ | --------------- |
| 0 %              | 125 ns        | 130 ns (**+4 %**)  | 406 ns (+224 %) |
| 10 %             | 255 ns        | 206 ns (**−19 %**) | 490 ns (+92 %)  |
| 50 %             | 782 ns        | 502 ns (**−36 %**) | 828 ns (+6 %)   |

A few nanoseconds per call when nothing fails; faster than throwing once a few percent of calls fail (no stack traces); `Result.gen` adds ~280 ns per call. In exchange, failures are part of the type. Details: [Cost vs. benefit](https://nandordudas.github.io/result-ts/reference/cost-benefit).

A bundler keeps only what you import:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/public/charts/sizes-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/public/charts/sizes-light.svg">
  <img alt="Bundle size by import: ok and err 0.7 kB, with gen 0.8 kB, ok and ResultPromise 0.9 kB, the whole Result namespace 1.4 kB." src="./docs/public/charts/sizes-light.svg" width="720">
</picture>

## Agent skill

The package ships an agent skill (`skills/result-ts`) that teaches coding agents (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot) to apply the library: expected failures vs. defects, tagged errors, `Result.gen` with cleanup, boundaries, migration from `try` / `catch`, and a review checklist.

```sh
npx skills add nandordudas/result-ts
```

More: [AI agent skill](https://nandordudas.github.io/result-ts/guide/agent-skill).

## Prior art

- [typescript-result](https://github.com/everweij/typescript-result): the same core idea (generators, `Result.wrap` / `Result.try`); its `match().when(ErrorClass, …)` handles errors that are `Error` subclasses.
- [neverthrow](https://github.com/supermacro/neverthrow), [Effect](https://effect.website): Effect's tagged errors inspired `catchTag`.

This project differs in its `using` / `DisposableStack` integration, exhaustive `matchTag` and `catchTag` that remove handled variants, and the no-build, erasable-only source. The [comparison](https://nandordudas.github.io/result-ts/reference/comparison) says when to choose one of the others.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md); security reports: [SECURITY.md](./SECURITY.md). Versioning follows [semver](https://nandordudas.github.io/result-ts/reference/compatibility#versioning); release notes are on [GitHub Releases](https://github.com/nandordudas/result-ts/releases).

## License

[MIT](./LICENSE) © Nandor Dudas
