# result-ts

[![npm](https://img.shields.io/npm/v/@nandordudas/result-ts?color=10b981)](https://www.npmjs.com/package/@nandordudas/result-ts)
[![Unit Test](https://github.com/nandordudas/result-ts/actions/workflows/unit-test.yml/badge.svg)](https://github.com/nandordudas/result-ts/actions/workflows/unit-test.yml)
[![bundle size](https://img.shields.io/bundlejs/size/@nandordudas/result-ts)](https://bundlejs.com/?q=@nandordudas/result-ts)
[![license](https://img.shields.io/github/license/nandordudas/result-ts)](./LICENSE)
[![docs](https://img.shields.io/badge/docs-nandordudas.github.io%2Fresult--ts-10b981)](https://nandordudas.github.io/result-ts/)

**[Documentation →](https://nandordudas.github.io/result-ts/)** guide, recipes with interactive diagrams, and API reference.

Typed `Result<T, E>` for TypeScript. Errors appear in function signatures, so the compiler makes callers handle them, and with generators the code reads like `try`/`await`. It works with `using` / `await using` for resource cleanup.

- `Ok` / `Err` classes. Methods work on a `Result` without narrowing, and `if (r.ok)` still narrows.
- `Result.gen` / `Result.genAsync`: `const x = yield* result` returns the value or exits early with the `Err`, like Rust's `?`.
- Early exit closes the generator, so `using` / `await using` resources are disposed and `finally` blocks run.
- Tagged errors (`{ type: "NotFound", ... }`): `catchTag` removes a handled variant from the error type; `matchTag` is an exhaustive match.
- Type helpers: `OkOf<typeof fn>` / `ErrOf<typeof fn>` read the types from a function, a promise or a result.
- No runtime dependencies. About 1.9 kB gzip (1.4 kB minified). One ESM file for Node and browsers.
- The source uses only erasable syntax, so Node runs it directly with type stripping (no build step needed in development).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/result-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/result-flow-light.svg">
  <img alt="How a value becomes a handled Result: throwing code goes through Interop (Result.try, fromAsync, wrap) and your own functions return ok or err; both produce Result&lt;T, E&gt;, which flows through combinators or Result.gen (disposing using resources on early exit) to handling with match, matchTag and catchTag, or crosses JSON and worker boundaries as a plain object." src="./docs/result-flow-light.svg" width="574">
</picture>

Expected failures travel as typed `Err` values; defects keep throwing. Diagram source: [`docs/diagrams/result-flow.architecture.json`](./docs/diagrams/result-flow.architecture.json) (made with [archify](https://github.com/tt-a1i/archify)).

## Cost vs. benefit

Measured on a realistic handler (parse JSON, validate, compute; Node 26, Apple Silicon):

| Invalid requests | throw / catch | Result `andThen`   | `Result.gen`    |
| ---------------- | ------------- | ------------------ | --------------- |
| 0 %              | 124 ns        | 133 ns (**+7 %**)  | 411 ns (+231 %) |
| 10 %             | 255 ns        | 209 ns (**−18 %**) | 499 ns (+96 %)  |
| 50 %             | 781 ns        | 520 ns (**−33 %**) | 813 ns (+4 %)   |

When nothing fails, Result costs a few nanoseconds per call (+3–7 %). Once about 10 % of calls fail, it is faster than throwing, because a `throw` captures a stack trace. `Result.gen` adds ~290 ns per call, which is negligible next to I/O and noticeable in tight CPU loops. In exchange, failures become part of the type: callers must handle them, `matchTag` breaks the build when a new variant appears, and cleanup always runs. Details: [Cost vs. benefit](https://nandordudas.github.io/result-ts/reference/cost-benefit).

## Requirements

- **Node.js ≥ 22.** ESM only; `require()` of the package works on Node ≥ 22.12. CI installs the published package on Node 22, 24 and 26.
- **Browsers:** any ES2022 browser (Chrome 94, Firefox 93, Safari 16.4). `Error.isError` is used when present, otherwise `instanceof Error`. The library uses no newer runtime APIs.
- **TypeScript ≥ 5.8** with `strict` and `"lib": ["esnext"]`; tested with 7.0. `using` / `DisposableStack` are only needed for your own code (as in the examples), not by the library.

## Install

```sh
pnpm add @nandordudas/result-ts
```

```ts
import { err, ok, Result } from '@nandordudas/result-ts' // dist/result.js + dist/result.d.ts
```

Without a bundler, `dist/result.min.js` (the `unpkg` / `jsdelivr` entry) works as `<script type="module">`.

## Agent skill

The package ships an agent skill (`skills/result-ts`) that teaches coding agents (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot) to apply the library properly: expected failures vs. defects, tagged errors, `Result.gen` with resource cleanup, boundaries, migration from `try` / `catch`, and a review checklist.

```sh
npx skills add nandordudas/result-ts
# or, from the installed package:
ln -s ../../node_modules/@nandordudas/result-ts/skills/result-ts .claude/skills/result-ts
```

More: [AI agent skill](https://nandordudas.github.io/result-ts/guide/agent-skill).

## Example

```ts
import { err, ok, Result } from '@nandordudas/result-ts'

type TransferError =
  | { type: 'AccountNotFound'; id: string }
  | { type: 'InsufficientFunds'; id: string; balance: number; amount: number }

function transfer(db: Db, from: string, to: string, amount: number) {
  return Result.genAsync(async function* () {
    await using tx = await db.begin() // rolls back on any exit unless committed
    const src = yield* await tx.getAccount(from) // Err → stop here, tx disposed
    const dst = yield* await tx.getAccount(to)
    const remaining = yield* debit(src, amount)
    await tx.setBalance(src.id, remaining)
    await tx.setBalance(dst.id, dst.balance + amount)
    await tx.commit()
    return ok({ from, to, amount })
  })
}
// inferred: AsyncResult<{ from; to; amount }, TransferError>

const r = await transfer(db, 'alice', 'bob', 30)
const message = r.match({
  ok: receipt => `sent ${receipt.amount}`,
  err: e =>
    Result.matchTag(e, {
      AccountNotFound: e => `no account ${e.id}`,
      InsufficientFunds: e => `balance ${e.balance} < ${e.amount}`,
    }),
})
```

More examples, each covered by tests (walkthroughs on the [docs site](https://nandordudas.github.io/result-ts/recipes/http)):

- [`examples/transfer.ts`](examples/transfer.ts): transaction with `await using`, `catchTag` recovery, types read with `OkOf` / `ErrOf`
- [`examples/config.ts`](examples/config.ts): file loading with an auto-closed `FileHandle`, JSON parsing, validation with `Result.all`
- [`examples/resources.ts`](examples/resources.ts): opening several resources with `DisposableStack` + `stack.move()`, plus a scoped span with `using`
- [`examples/http.ts`](examples/http.ts): `fetch` with `AbortSignal.timeout`/`any`, tagged HTTP errors, decoding unknown JSON, retries chosen by error type
- [`examples/signup.ts`](examples/signup.ts): validation → service → controller layers; fail-fast vs collect-all form errors; errors mapped to HTTP statuses with `matchTag`
- [`examples/worker.ts`](examples/worker.ts): Results across `worker_threads` (`toJSON` → `isJSON` → `fromJSON`), `Promise.withResolvers` to match replies to requests, `await using` for the worker
- [`examples/validation.ts`](examples/validation.ts): Zod and Valibot through one Standard Schema adapter, plus sync `fromZod` / `fromValibot`
- [`examples/files.ts`](examples/files.ts): errno codes as tagged errors, atomic writes with a self-removing `await using` temp file
- [`examples/drizzle.ts`](examples/drizzle.ts): Drizzle transactions where `Ok` commits and `Err` rolls back (tested on PGlite)
- [`examples/browser/`](examples/browser): typed Web Worker RPC with timeouts, and jQuery `$.ajax` as a `Result`
- [`examples/vue/`](examples/vue) and [`examples/react/`](examples/react): a composable and a hook that keep stale responses out of the UI

## API

|                   |                                                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Create**        | `ok(value)`, `ok()`, `err(error)` (keeps literal types), `Result.fromJSON(json)` (checks the shape, throws `TypeError` if malformed)                     |
| **Check**         | `r.ok`, `r.isOk()`, `r.isErr()`, `x instanceof Ok`, `Result.is(x)`, `isTagged(error, tag)`                                                               |
| **Assert**        | `assertOk(r, msg?)`, `assertErr(r, msg?)`: TypeScript assertion functions that throw `UnwrapError` and narrow `r` afterwards                             |
| **Transform**     | `map`, `mapErr`, `andThen`, `orElse`, `catchTag(tag, f)`                                                                                                 |
| **Side effects**  | `inspect`, `inspectErr`                                                                                                                                  |
| **Extract**       | `match({ ok, err })`, `unwrapOr`, `unwrapOrElse`, `unwrap`, `expect(msg)`, `unwrapErr` (the last three throw `UnwrapError`, with the payload as `cause`) |
| **Throwing code** | `Result.try(f, onThrow?)`, `Result.fromAsync(f, onReject?)`, `Result.wrap(fn, onThrow?)`, `Result.wrapAsync(fn, onReject?)`                              |
| **Collections**   | `Result.all(tuple \| iterable \| record)`: the first `Err`, or all values in the input's shape                                                           |
| **Do-notation**   | `Result.gen(function* () {...})`, `Result.genAsync(async function* () {...})`                                                                            |
| **Tagged errors** | `Result.matchTag(error, handlers)`, `isTagged(error, tag)`, `TagOf<E>`, `ByTag<E, K>`                                                                    |
| **Serialization** | `r.toJSON()`, `Result.fromJSON(json)`, `isResultJSON(x)` / `Result.isJSON(x)`                                                                            |
| **Types**         | `Result<T, E>`, `AsyncResult<T, E>`, `OkOf<X>`, `ErrOf<X>`, `ResultJSON<T, E>`                                                                           |

## Rules of thumb

- **Expected failures → `Err`. Bugs → throw.** `gen`, `genAsync` and the combinators don't catch exceptions.
- **Use plain objects as errors, tagged with a `type` field.** `JSON.stringify` turns an `Error` into `{}`, so logging a Result that holds one loses the message.
- **Convert at process boundaries.** Class instances don't survive JSON, `structuredClone` or `postMessage`; use `r.toJSON()` and `Result.fromJSON()`. `fromJSON` checks only the `{ ok, value | error }` shape; validate the payload yourself if it comes from an untrusted source.
- **Don't `yield*` inside `finally`**: cleanup would stop partway, so `gen` throws instead.
- **`instanceof` works across module copies.** Instances carry a `Symbol.for("result-ts.Result@1")` brand (non-enumerable, on the prototype) and `Ok` / `Err` define `Symbol.hasInstance`, so results from a duplicate install are still recognised. A future major version will change the brand.
- **Assertion functions need a declared target.** `assertOk(r)` works; calling an assertion through an object without an explicit type annotation (e.g. `const helpers = { assertOk }`) is a TypeScript error (TS2775), so they are exported as standalone functions.

## Development

```sh
pnpm install
pnpm check   # lint (oxfmt --check + oxlint) → typecheck → build (+ size budget) → lint:pkg (publint, attw) → test (100% coverage gate)
pnpm bench          # vitest benchmarks (bench/)
pnpm test:install   # install the published package with npm and pnpm, check ESM, require(), types, provenance
pnpm deps           # list outdated dependencies, majors included (taze)
pnpm deps:update    # choose updates interactively, write package.json, install
```

| Tool                           | Role                                                                                                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 7 (`tsc`)           | typecheck, including the compile-time tests in `src/result.type-test.ts`                                                                                         |
| vitest + `@vitest/coverage-v8` | runtime tests in `src/`, `examples/`, and `test/dist.test.ts` (imports the built package through its `exports` map); benchmarks                                  |
| Rslib                          | `dist/result.js` (ESM, dead code removed), `dist/result.min.js`, declarations via `tsgo`                                                                         |
| oxlint                         | the rules of `@antfu/eslint-config`, migrated with `@oxlint/migrate --type-aware`, plus its ESLint plugins as oxlint JS plugins; type-aware rules via `tsgolint` |
| oxfmt                          | formatting in antfu style (single quotes, no semicolons), import sorting                                                                                         |

ESLint itself is not used: typescript-eslint needs the TypeScript JS API, which TypeScript 7 no longer ships. VS Code settings and recommended extensions are in `.vscode/`.

## Release

Every third-party action is pinned to a commit SHA (Dependabot keeps them current); workflows pass actionlint and zizmor.

- `unit-test.yml`: lint, typecheck, build and package checks; tests on Ubuntu and Windows with Node 24 and 26, for every push and pull request to `main`.
- `release.yml`: runs when a `v*` tag is pushed. It checks the tag against `package.json`, runs `pnpm check`, publishes to npm through [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC, with provenance, no npm token stored in GitHub), then writes the GitHub release notes from conventional commits with [changelogithub](https://github.com/made-in-common/changelogithub).
- `install-test.yml`: after each release (or on demand), installs the published version with npm and pnpm on Node 22, 24 and 26.

Repository rulesets: `main` cannot be force-pushed or deleted; only admins can create, move or delete `v*` tags, so only they can trigger a publish.

```sh
pnpm release   # bumpp: choose the version, commit, tag v<version> and push → release.yml publishes
```

## Prior art

- [typescript-result](https://github.com/everweij/typescript-result): a published, battle-tested package with the same core idea (generators, `Result.wrap` / `Result.try`). Its `AsyncResult` can be chained without awaiting each step, and its `match().when(ErrorClass, …)` handles errors that are `Error` subclasses. Use it if you want a maintained npm package.
- [neverthrow](https://github.com/supermacro/neverthrow), [Effect](https://effect.website): Effect's tagged errors inspired `catchTag`.

This project differs in its `using` / `DisposableStack` integration, exhaustive `matchTag` and `catchTag` that remove handled variants, and the no-build, erasable-only source.

## Versioning

[Semantic versioning](https://semver.org) from 1.0.0 on:

- **Major**: anything that can break a compiling consumer, including narrower types, removed or renamed exports, and a higher minimum Node.js or browser version. The cross-copy brand (`Symbol.for('result-ts.Result@1')`) changes only with a major.
- **Minor**: new exports, methods or overloads, and wider types.
- **Patch**: fixes and documentation.

Release notes for every version are on [GitHub Releases](https://github.com/nandordudas/result-ts/releases).

## License

[MIT](./LICENSE) © Nandor Dudas
