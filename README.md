# result-ts

Typed `Result<T, E>` for TypeScript. Errors appear in function signatures, so the compiler makes callers handle them, and with generators the code reads like `try`/`await`. It works with `using` / `await using` for resource cleanup.

- `Ok` / `Err` classes. Methods work on a `Result` without narrowing, and `if (r.ok)` still narrows.
- `Result.gen` / `Result.genAsync`: `const x = yield* result` returns the value or exits early with the `Err`, like Rust's `?`.
- Early exit closes the generator, so `using` / `await using` resources are disposed and `finally` blocks run.
- Tagged errors (`{ type: "NotFound", ... }`): `catchTag` removes a handled variant from the error type; `matchTag` is an exhaustive match.
- Type helpers: `OkOf<typeof fn>` / `ErrOf<typeof fn>` read the types from a function, a promise or a result.
- No dependencies and no build step: the source uses only erasable syntax and runs directly on Node's type stripping.

## Requirements

- Node.js ≥ 24 (`using`, `DisposableStack`, `Promise.try`, iterator helpers, `Error.isError`)
- TypeScript ≥ 5.8 with `strict`, `"lib": ["esnext"]` (tested with 7.0)

## Example

```ts
import { Result, err, ok, type AsyncResult } from "./src/result.ts";

type TransferError =
  | { type: "AccountNotFound"; id: string }
  | { type: "InsufficientFunds"; id: string; balance: number; amount: number };

function transfer(db: Db, from: string, to: string, amount: number) {
  return Result.genAsync(async function* () {
    await using tx = await db.begin(); // rolls back on any exit unless committed
    const src = yield* await tx.getAccount(from); // Err → stop here, tx disposed
    const dst = yield* await tx.getAccount(to);
    const remaining = yield* debit(src, amount);
    await tx.setBalance(src.id, remaining);
    await tx.setBalance(dst.id, dst.balance + amount);
    await tx.commit();
    return ok({ from, to, amount });
  });
}
// inferred: AsyncResult<{ from; to; amount }, TransferError>

const r = await transfer(db, "alice", "bob", 30);
const message = r.match({
  ok: (receipt) => `sent ${receipt.amount}`,
  err: (e) =>
    Result.matchTag(e, {
      AccountNotFound: (e) => `no account ${e.id}`,
      InsufficientFunds: (e) => `balance ${e.balance} < ${e.amount}`,
    }),
});
```

More examples, each covered by tests:

- [`examples/transfer.ts`](examples/transfer.ts): transaction with `await using`, `catchTag` recovery, types read with `OkOf` / `ErrOf`
- [`examples/config.ts`](examples/config.ts): file loading with an auto-closed `FileHandle`, JSON parsing, validation with `Result.all`
- [`examples/resources.ts`](examples/resources.ts): opening several resources with `DisposableStack` + `stack.move()`, plus a scoped span with `using`
- [`examples/http.ts`](examples/http.ts): `fetch` with `AbortSignal.timeout`/`any`, tagged HTTP errors, decoding unknown JSON, retries chosen by error type
- [`examples/signup.ts`](examples/signup.ts): validation → service → controller layers; fail-fast vs collect-all form errors; errors mapped to HTTP statuses with `matchTag`
- [`examples/worker.ts`](examples/worker.ts): Results across `worker_threads` (`toJSON` → `isJSON` → `fromJSON`), `Promise.withResolvers` to match replies to requests, `await using` for the worker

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
pnpm check     # tsc (strict, includes type-level tests) + vitest with 100% coverage gate
```

Tests: `src/result.test.ts` (runtime), `src/result.type-test.ts` (compile-time), `examples/examples.test.ts`.

## Prior art

- [typescript-result](https://github.com/everweij/typescript-result): a published, battle-tested package with the same core idea (generators, `Result.wrap` / `Result.try`). Its `AsyncResult` can be chained without awaiting each step, and its `match().when(ErrorClass, …)` handles errors that are `Error` subclasses. Use it if you want a maintained npm package.
- [neverthrow](https://github.com/supermacro/neverthrow), [Effect](https://effect.website): Effect's tagged errors inspired `catchTag`.

This project differs in its `using` / `DisposableStack` integration, exhaustive `matchTag` and `catchTag` that remove handled variants, and the no-build, erasable-only source.
