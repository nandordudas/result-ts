---
description: 'Close files, connections and transactions on every path: using, await using and DisposableStack inside Result.gen.'
---

# Resource cleanup

Explicit Resource Management (`using`, `await using`, `DisposableStack`) is standard JavaScript (ES2027) and supported by Node ≥ 24 and TypeScript ≥ 5.2. It combines naturally with `Result.gen`: an early `Err` **closes** the generator, which disposes every `using` declaration in reverse order before the `Err` is returned.

## `using` inside `Result.gen`

<<< @/snippets/resources.ts#using{2,3}

No `try` / `finally`, no manual cleanup on each error path - the connection is closed on success, on `Err`, and on exceptions.

## Acquiring several resources: `DisposableStack`

When each acquisition can fail, earlier ones must be released if a later one fails - but on success the **caller** should own them:

<<< @/snippets/resources.ts#stack{6}

<DocsVideo name="cleanup" title="The third connection fails, so the first two are closed in reverse order. When all three open, the caller gets them." />

`stack.move()` transfers everything out of the stack, so leaving the generator no longer disposes them; the returned object disposes them when the caller's `using` scope ends.

## Cleanup without a disposable: `defer`

Not everything has a `[Symbol.dispose]` method. `defer` registers a plain callback, like Go's `defer`:

<<< @/snippets/resources.ts#defer{4}

Callbacks run in reverse order. Register each one right after the step it undoes. For async cleanup use `await using` with `AsyncDisposableStack` in `Result.genAsync`.

## `await using`: transactions that roll back

<<< @/snippets/resources.ts#await-using{13,14}

`Result.genAsync` awaits `[Symbol.asyncDispose]` before its promise settles, so the rollback is finished when the caller sees the `Err`.

<ArchifyDiagram name="transaction" title="Transaction with await using: commit or roll back" :height="720" />

The full, tested version is the [Database transaction recipe](/recipes/transaction).

::: info Runtime support
The library itself does not use `using` (it runs on Node 22 and ES2022 browsers). Your code needs Node ≥ 24, or a TypeScript / bundler target that down-levels `using`.

Down-leveling covers the syntax only. `DisposableStack` and `AsyncDisposableStack` are globals of the runtime: on Node 22 and in browsers without them, add a polyfill, and in browsers without `Symbol.dispose` load it before any class that uses the symbol.
:::
