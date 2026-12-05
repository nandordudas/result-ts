# Handling results

At some point a `Result` has to become something else: a response, a rendered view, a log line. Pick the tool that matches the place.

## Narrowing

<<< @/snippets/handling.ts#narrow

`r.ok` is a literal discriminant (`true` / `false`), so `if (r.ok)` narrows exactly like a hand-written union. `isOk()` / `isErr()` are type guards that read well in conditions.

## `match` — both cases as one expression

<<< @/snippets/handling.ts#match

The result type is the union of both handlers' return types. For tagged errors, combine it with [`matchTag`](./tagged-errors#matchtag) to handle each variant.

## Fallback values

<<< @/snippets/handling.ts#fallbacks

## `unwrap` and `expect` — only for invariants

<<< @/snippets/handling.ts#unwrap

::: warning
`unwrap()` turns an expected failure back into an exception. Use it in tests, scripts, and places where an `Err` really is a bug — and prefer `expect(message)` so the crash explains _why_ it should not have happened. They throw `UnwrapError` with the payload as `cause`.
:::

## Choosing

| You need…               | Use                                      |
| ----------------------- | ---------------------------------------- |
| different code paths    | `if (r.ok)` / `r.isErr()`                |
| a value from both cases | `match`                                  |
| a default               | `unwrapOr` / `unwrapOrElse`              |
| per-variant handling    | `Result.matchTag`                        |
| a crash with context    | `expect(message)`                        |
| to assert in a test     | [`assertOk` / `assertErr`](./assertions) |
