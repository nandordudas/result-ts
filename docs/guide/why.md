---
description: 'Why put failures in the return type: what exceptions hide, expected failures versus defects, and when not to use a Result.'
---

# Why Result?

TypeScript tracks almost everything about a function - except how it fails. `throw` is invisible in the signature, so every caller has to read the implementation (and everything it calls) to know what can go wrong.

## Exceptions hide the contract

```ts
async function getUser(id: string): Promise<User> {
  const res = await fetch(`/users/${id}`) // can reject: network, abort, DNS
  if (!res.ok) throw new HttpError(res.status) // can throw
  return res.json() // can reject: invalid JSON
}
// The type says: Promise<User>. Nothing else.
```

`catch (e)` then receives `unknown`. Which errors exist, which are retryable, and which are bugs is left to convention.

## A Result makes it a value

```ts
type GetUserError =
  | { type: 'Network'; cause: unknown }
  | { type: 'HttpStatus'; status: number }
  | { type: 'InvalidJson' }

async function getUser(id: string): AsyncResult<User, GetUserError> {
  /* … */
}
// The type says exactly what can go wrong, and the compiler holds callers to it.
```

The call site changes from guessing to checking:

::: code-group

```ts [with throw]
try {
  render(await getUser(id))
} catch (e) {
  showError(e) // e: unknown - which errors? who knows
}
```

```ts [with Result]
const result = await getUser(id)
result.match({
  ok: render,
  // a handler per variant; a new variant is a compile error here
  err: e => Result.matchTag(e, { Network: retryLater, HttpStatus: showStatus, InvalidJson: report }),
})
```

:::

## Expected failures vs. defects

result-ts draws one line, and everything else follows from it:

| Question         | Expected failure                                                                 | Defect                                               |
| ---------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Examples         | invalid input, not found, conflict, timeout                                      | `undefined is not a function`, broken invariant      |
| Who handles it   | the caller, explicitly                                                           | nobody - fix the code                                |
| Mechanism        | `return err({ type: … })`                                                        | `throw`                                              |
| Library behavior | typed, chainable, exhaustive                                                     | **never caught** by `gen`, combinators or `catchTag` |
| Stack trace      | none: the `type` and fields say what happened ([why](./creating#no-stack-trace)) | yes: it says where the bug is                        |

::: tip Rule of thumb
If a caller could reasonably do something different because of it, it is an `Err`. If the only correct reaction is a bug report, let it throw.
:::

## What result-ts adds over a plain union

- **Methods on both variants** (`map`, `andThen`, `match`, …) that also work before narrowing.
- **Do-notation** with `yield*` instead of nested callbacks - see [Generators](./generators).
- **Resource safety**: early exits dispose `using` resources - see [Resource cleanup](./resources).
- **Tagged-error tooling**: exhaustive `matchTag`, narrowing `catchTag`, type utilities.
- **Boundary helpers** for throwing code, JSON and workers.

## Prior art

[typescript-result](https://github.com/everweij/typescript-result), [neverthrow](https://github.com/supermacro/neverthrow) and [Effect](https://effect.website) explore the same space. result-ts focuses on explicit resource management (`using`, `DisposableStack`), exhaustive tagged errors, and a small, erasable-TypeScript source. The [comparison](/reference/comparison) shows them side by side and says when to choose one of them instead.
