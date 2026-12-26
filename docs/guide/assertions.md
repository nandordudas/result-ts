---
description: 'Assert and guard results: assertOk and assertErr, instanceof across package copies, comparing results in tests, and custom error messages.'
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

## Guards

<<< @/snippets/assertions.ts#guards

`instanceof Ok` / `Err` and `Result.is` use a shared brand (`Symbol.for('result-ts.Result@1')`), so results from a **second copy** of the package (monorepos, duplicated installs, bundled dependencies) are still recognized.

The brand is public by design (any copy of the package must find it), so a guard **identifies** results, it does not authenticate them: code in the same realm can forge one. Data from JSON or `postMessage` cannot carry the symbol; check it with [`Result.isJSON`](./serialization#receiving) instead.

For hot paths, `r.ok` is the fastest check - see [Performance](/reference/performance).

## `UnwrapError`

<<< @/snippets/assertions.ts#unwrap-error

`unwrap`, `expect`, `unwrapErr`, `assertOk` and `assertErr` all throw `UnwrapError`; the unexpected payload is in `cause`, which loggers and Node's inspector print.

## Custom messages {#messages}

**Since 1.4.** `setMessages` replaces the texts of the errors the library itself throws. The keys are typed (see [`Messages`](/reference/api#standalone-exports)); what you leave out keeps its default. The error class and `cause` stay the same.

<<< @/snippets/messages.ts#library

The texts can live in a module of their own, imported normally or on demand. Use the same export names:

<<< @/snippets/messages.custom.ts

<<< @/snippets/messages.ts#lazy

The default texts are a module too, `@nandordudas/result-ts/messages`:

<<< @/snippets/messages.ts#defaults

Errors are thrown synchronously, so the library cannot wait for a text: until yours are loaded, the defaults apply. They are therefore always part of the main file; the `/messages` entry is a separate copy to build on.

The map is global to one copy of the package, so set it once when your application starts, not inside a library.

These errors report bugs to developers. For the text your **users** see, map your own tagged errors with [`matchTag`](./tagged-errors#matchtag):

<<< @/snippets/messages.ts#own
