---
description: 'Turn a Result into a response, a view or a log line: match, early return, fallbacks, and when unwrap is right.'
---

# Handling results

At some point a `Result` has to become something else: a response, a rendered view, a log line. Pick the tool that matches the place.

## Narrowing

<<< @/snippets/handling.ts#narrow

`r.ok` is a literal discriminant (`true` / `false`), so `if (r.ok)` narrows exactly like a hand-written union. `isOk()` / `isErr()` are type guards that read well in conditions.

## `match` - both cases as one expression

<<< @/snippets/handling.ts#match

The result type is the union of both handlers' return types. For tagged errors, combine it with [`matchTag`](./tagged-errors#matchtag) to handle each variant.

## Fallback values

<<< @/snippets/handling.ts#fallbacks

## `unwrap` and `expect` - only for invariants

<<< @/snippets/handling.ts#unwrap

::: warning
`unwrap()` turns an expected failure back into an exception. Use it in tests, scripts, and places where an `Err` really is a bug - and prefer `expect(message)` so the crash explains _why_ it should not have happened. They throw `UnwrapError` with the payload as `cause`. The message of `unwrap()` is the key `result-ts:unwrap`, unless you turn on the [texts](./messages).
:::

## Early return

In a function that returns a `Result` of a **different** success type, return a fresh `Err`:

```ts
function total(body: string): Result<number, OrderError> {
  const order = parse(body) // Result<Order, OrderError>
  if (!order.ok) return err(order.error) // ✅ Result<never, OrderError>
  // if (!order.ok) return order          // ✗ Err<Order, …> is not Result<number, …>
  return ok(order.value.quantity * order.value.unitPrice)
}
```

`Result.gen` does this for you with `yield*`.

## Do not drop a Result {#ignored}

A call whose Result nobody looks at hides its failure. An exception would have stopped the program; an ignored `Err` does nothing:

```ts
await saveOrder(order) // ✗ compiles, and an Err is gone without a trace

const saved = await saveOrder(order) // ✅
if (!saved.ok) return err(saved.error)
```

- **Neither TypeScript nor the linter reports it.** `no-floating-promises` finds a missing `await`, not a dropped Result. Look for it in code review: a line that only calls a function returning a `Result` is suspicious.
- **Inside `Result.gen`, write `yield*`** also when you do not need the value: `yield* await saveOrder(order)`.
- **In a test's setup, add `.unwrap()`**, so that a failed setup fails there and not in a later assertion.
- **When a failure really does not matter, say so:** `(await track(event)).inspectErr(log)`.

## Choosing

| You need…               | Use                                      |
| ----------------------- | ---------------------------------------- |
| different code paths    | `if (r.ok)` / `r.isErr()`                |
| a value from both cases | `match`                                  |
| a default               | `unwrapOr` / `unwrapOrElse`              |
| per-variant handling    | `Result.matchTag`                        |
| a crash with context    | `expect(message)`                        |
| to assert in a test     | [`assertOk` / `assertErr`](./assertions) |
