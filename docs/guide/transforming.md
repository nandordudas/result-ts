---
description: 'Transform and chain results without narrowing first: map, mapErr, andThen, orElse, catchTag and inspect.'
---

# Transforming

Every method exists on both `Ok` and `Err`, with identical signatures - you can call them on a `Result` without narrowing first. Results are immutable: nothing is mutated, and a result that passes through unchanged is returned as the same instance, not copied.

<DocsVideo name="transforming" title="Two tracks: map and andThen work on an Ok, mapErr and orElse on an Err. andThen and orElse can switch the track." />

## `map` and `mapErr`

<<< @/snippets/transforming.ts#map

- `map` transforms the value of an `Ok`; an `Err` passes through untouched.
- `mapErr` transforms the error of an `Err`; an `Ok` passes through.

## `andThen` - the next step can fail

<<< @/snippets/transforming.ts#andThen{3}

`andThen` takes a function that returns a `Result`. Error types accumulate: chaining a `Result<A, E1>` with a step that can fail with `E2` gives `Result<B, E1 | E2>`.

::: tip More than two steps?
Long `andThen` chains nest quickly. [`Result.gen`](./generators) expresses the same logic as straight-line code.
:::

## `orElse` - recover from an `Err`

<<< @/snippets/transforming.ts#orElse{4}

`orElse` is `andThen` for the error side: return `ok(…)` to recover, or `err(…)` to fail with something else. The result's error type is whatever the handler can return - here the handler recovers from `Missing` and re-returns the rest, so only the `Invalid` variant is left.

For recovering **one variant** of a tagged union, [`catchTag`](./tagged-errors#catchtag) is more precise.

## `inspect` and `inspectErr` - side effects

<<< @/snippets/transforming.ts#inspect

Run logging or metrics without changing the result. Both return the same instance.

## Cheat sheet

| Method                         | On `Ok(v)`            | On `Err(e)`                               |
| ------------------------------ | --------------------- | ----------------------------------------- |
| `map(f)`                       | `Ok(f(v))`            | `Err(e)`                                  |
| `mapErr(f)`                    | `Ok(v)`               | `Err(f(e))`                               |
| `andThen(f)`                   | `f(v)`                | `Err(e)`                                  |
| `orElse(f)`                    | `Ok(v)`               | `f(e)`                                    |
| `catchTag(tag, f)`             | `Ok(v)`               | `f(e)` if `e.type === tag`, else `Err(e)` |
| `inspect(f)` / `inspectErr(f)` | runs `f(v)` / nothing | nothing / runs `f(e)`                     |
