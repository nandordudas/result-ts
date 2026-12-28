---
description: 'Write dependent steps as straight-line code with Result.gen and Result.genAsync: yield* unwraps an Ok and stops at the first Err.'
---

# Generators (do-notation)

Real operations have several steps that each can fail. With combinators the nesting grows with every dependent step:

<<< @/snippets/generators.ts#chain

`Result.gen` runs a generator function and lets you write the same logic top to bottom:

<<< @/snippets/generators.ts#gen{3,4}

## How `yield*` works

- `yield* ok(value)` **evaluates to `value`** immediately - the generator does not even suspend.
- `yield* err(e)` hands the `Err` to the driver, which **stops the generator** and makes `Result.gen` return that `Err`.
- The body's own `return` must be a `Result` (`ok(…)` or `err(…)`), which becomes the final result.
- The error type is inferred as the union of every yielded and returned error.

It is Rust's `?` operator, spelled `yield*`.

<ArchifyDiagram name="gen" title="Result.gen: how one call runs" :height="560" />

## Async: `Result.genAsync`

<<< @/snippets/generators.ts#genAsync{2,3}

Use `yield* await promiseOfResult` for async steps; synchronous results work with plain `yield*` in the same body.

## `this` in a class method {#this}

A generator is never an arrow function, so it has its own `this`: a plain `function* () {…}` that uses `this` does not compile (TS2683). Pass `this` as the first argument (**since 1.9**):

<<< @/snippets/generators.ts#this{5,7}

TypeScript infers its type, private fields included. `Result.genAsync(this, async function* () {…})` does the same.

Before 1.9, declare and bind it: `Result.gen(function* (this: Teams) {…}.bind(this))`. That still works.

## Rules

::: warning Exceptions are not caught
`gen` / `genAsync` only handle `Err` values. A `throw` inside the body propagates unchanged - it is a defect, not an expected failure. Wrap throwing APIs with [`Result.try` / `fromAsync`](./interop).
:::

::: tip A promise inside an `Ok`
In `genAsync`, `yield*` awaits the value of an `Ok` that holds a promise or another thenable, such as a lazy query builder, and the type says so. `gen` gives you the value as it is.
:::

::: danger Do not `yield*` inside `finally`
When an `Err` ends the body, the driver closes the generator with `return()`, which runs its `finally` blocks. A `yield*` on another `Err` in there would stop the cleanup halfway, so `gen` throws at that line: the rest of the block is skipped, and the cleanup around it still runs, unless that does the same: then the generator stops there, and the `using` resources outside it are **not disposed**. After a `return` or a `throw` in the body, `gen` cannot tell: that `Err` silently becomes the result, as with a `return` inside `finally`. Put cleanup in [`using` declarations](./resources).
:::

## When to use which

| Style                            | Best for                                                | Cost (see [Performance](/reference/performance)) |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| `Result.gen`                     | 3+ dependent steps, conditions between steps, resources | ~10× slower than `andThen` (generator overhead)  |
| `andThen` chain                  | 1–2 steps, pipelines                                    | fastest composition                              |
| `if (!r.ok) return err(r.error)` | hot loops                                               | fastest overall                                  |

All three produce identical results; choose for readability first and optimize measured hot paths.
