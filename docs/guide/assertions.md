---
description: 'Assert and guard results: assertOk and assertErr, instanceof across package copies, and comparing results in tests.'
---

# Assertions & guards

## `assertOk` / `assertErr`

TypeScript assertion functions: they throw `UnwrapError` (payload as `cause`) when the expectation fails, and **narrow** the variable afterwards:

<<< @/snippets/assertions.ts#assert{1,2}

Great in tests and setup code. In production code, prefer handling both cases.

::: info Call them directly
Assertion signatures only narrow when called by a declared name (`assertOk(r)`). Calling one through an untyped object is TypeScript error TS2775, which is why they are standalone exports.
:::

## Comparing results in tests

Jest, Vitest, Chai and `node:assert` compare results by payload, and a failing assertion prints it:

```ts
expect(findUser('u2')).toEqual(err({ type: 'NotFound', id: 'u2' }))
// on a mismatch: expected { ok: true, value: … } to deeply equal { ok: false, error: … }
```

::: warning Jest 28, Chai 4.3.5 or newer
Jest 27 and older compare only what a result yields when iterated, so any two `Ok`s, or any two `Err`s, count as equal and the test passes for the wrong value. Compare `r.toJSON()` there. Chai before 4.3.5 finds the difference but fails with a `TypeError` instead of printing it.
:::

## Guards

<<< @/snippets/assertions.ts#guards

`instanceof Ok` / `Err` and `Result.is` use a shared brand (`Symbol.for('result-ts.Result@1')`), so results from a **second copy** of the package (monorepos, duplicated installs, bundled dependencies) are still recognized.

The brand is public by design (any copy of the package must find it), so a guard **identifies** results, it does not authenticate them: code in the same realm can forge one. Data from JSON or `postMessage` cannot carry the symbol; check it with [`Result.isJSON`](./serialization#receiving) instead.

::: warning Do not extend `Ok` or `Err`
A subclass inherits the brand check, so `instanceof` finds every `Err` in it: with `class NotFound extends Err<never, string> {}`, `err('x') instanceof NotFound` is `true`. To tell failures apart, give the error a `type`: see [tagged errors](./tagged-errors).
:::

For hot paths, `r.ok` is the fastest check - see [Performance](/reference/performance).

## `UnwrapError`

<<< @/snippets/assertions.ts#unwrap-error

`unwrap`, `expect`, `unwrapErr`, `assertOk` and `assertErr` all throw `UnwrapError`; the unexpected payload is in `cause`, which loggers and Node's inspector print.

Unlike `Ok` and `Err`, `UnwrapError` has no shared brand: `instanceof UnwrapError` is `false` for an error thrown by a **second copy** of the package. Where copies can meet, check `error.name === 'UnwrapError'` instead.

## Error messages {#messages}

The library's own errors show a key, such as `result-ts:unwrap`. [Error messages](./messages) lists the keys and shows how to turn on the texts, in English or your own.
