---
description: 'Move from try / catch to Result one call path at a time, without breaking the callers that have not moved yet.'
---

# Migrating from try / catch

Convert **one call path at a time, starting at the edges**. Every step compiles and keeps the behavior that unmigrated callers rely on, so the migration can stop or pause anywhere.

## The starting point

<<< @/snippets/migration.ts#before

Three failure modes, none of them in the signature: a missing cart, an empty cart and a declined card. Callers find them by reading the implementation.

## 1. List and classify the failures

For each way the call path can fail today (`throw`, rejected promises, `null` meaning "not found"), decide: could a caller reasonably react to it? Then it is an **expected failure** and becomes a tagged variant. Everything else (bugs, broken invariants, unknown driver errors) is a **defect** and keeps throwing.

<<< @/snippets/migration.ts#errors

## 2. Wrap the throwing edges, convert the body

<<< @/snippets/migration.ts#after{6,7,10}

- Third-party calls that throw go through [`Result.fromAsync`](./interop) with a mapper. The mapper returns a variant for the causes it recognizes and **rethrows the rest**, so a defect is not silently relabelled as an expected failure.
- `throw` on an expected path becomes `return err(…)`.
- The `try` / `await` sequence becomes [`Result.genAsync`](./generators) with `yield* await`.
- The return type is annotated: the error union is now the contract.

## 3. Keep old callers working

Callers that still expect exceptions get a one-line shim while you migrate upward:

<<< @/snippets/migration.ts#shim

`unwrap()` throws `UnwrapError` with the variant in `cause`, not the old `NotFoundError` or `DeclineError`: update a caller that checks the class. Delete the shim once its callers are migrated.

## 4. Move the handling up

At the caller, `try` / `catch` becomes `match` + `matchTag`. The handler is exhaustive: a new variant in `CheckoutError` is a compile error here until it gets a branch.

<<< @/snippets/migration.ts#handle

## Done when

- no `throw` remains on an expected path of the call path;
- no `catch` inspects error messages or classes;
- the error union is visible in every exported signature;
- the typecheck passes.

## Common mistakes

| Mistake                                                       | Instead                                                                                               |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| One catch-all mapper: `cause => ({ type: 'Failed', cause })`  | map known causes to precise variants, rethrow the rest                                                |
| `Error` instances as `Err` payloads                           | plain tagged objects: they serialize and cost no stack trace                                          |
| Converting defects (`TypeError`, `RangeError`) into `Err`     | let them throw; tests should crash on them                                                            |
| `if (!r.ok) return r` in a function with another success type | `return err(r.error)`, or `yield*` in `Result.gen` (see [Handling](./handling#early-return))          |
| `Result.try(async () => …)`                                   | `Result.fromAsync`: `try` does not await (see [Wrapping](./interop))                                  |
| `result.map(async …)` on a plain `Result`                     | `ResultPromise.from(result).map(async …)` (see [Async chaining](./async#starting-from-a-sync-result)) |
| Migrating callees and callers in one step                     | the `unwrap()` shim keeps each step small                                                             |
