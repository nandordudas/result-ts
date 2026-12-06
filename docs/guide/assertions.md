# Assertions & guards

## `assertOk` / `assertErr`

TypeScript assertion functions: they throw `UnwrapError` (payload as `cause`) when the expectation fails, and **narrow** the variable afterwards:

<<< @/snippets/assertions.ts#assert{1,2}

Great in tests and setup code. In production code, prefer handling both cases.

::: info Call them directly
Assertion signatures only narrow when called by a declared name (`assertOk(r)`). Calling one through an untyped object is TypeScript error TS2775, which is why they are standalone exports.
:::

## Guards

<<< @/snippets/assertions.ts#guards

`instanceof Ok` / `Err` and `Result.is` use a shared brand (`Symbol.for('result-ts.Result@1')`), so results from a **second copy** of the package (monorepos, duplicated installs, bundled dependencies) are still recognized.

The brand is public by design (any copy of the package must find it), so a guard **identifies** results, it does not authenticate them: code in the same realm can forge one. Data from JSON or `postMessage` cannot carry the symbol; check it with [`Result.isJSON`](./serialization#receiving) instead.

For hot paths, `r.ok` is the fastest check - see [Performance](/reference/performance).

## `UnwrapError`

<<< @/snippets/assertions.ts#unwrap-error

`unwrap`, `expect`, `unwrapErr`, `assertOk` and `assertErr` all throw `UnwrapError`; the unexpected payload is in `cause`, which loggers and Node's inspector print.
