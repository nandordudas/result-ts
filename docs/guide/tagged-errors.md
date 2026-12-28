---
description: 'Model failures as a union of plain tagged objects and handle them exhaustively with matchTag, catchTag and taggedBy.'
---

# Tagged errors

A **tagged error** is a plain object whose `type` field is a string literal. A union of them describes every way an operation can fail:

<<< @/snippets/tagged-errors.ts#define

## `matchTag` - exhaustive handling {#matchtag}

<<< @/snippets/tagged-errors.ts#matchTag{4-6}

- One handler per variant, each receiving the **narrowed** member (`e.reason`, `e.missing`, …).
- The return type is the union of the handlers' return types.
- **Exhaustive**: forget a variant, or add one to `PaymentError` later, and every `matchTag` over it stops compiling:

```ts
Result.matchTag(e, { CardDeclined: () => 402, InsufficientFunds: () => 402 }) // [!code error]
// ✗ Property 'ProviderDown' is missing in type '{ CardDeclined: …; InsufficientFunds: … }'
```

- **No leftovers** (**since 1.8**): remove a variant from `PaymentError`, and its old handler is a compile error too. A table declared before the call may have more handlers than the error needs, so several unions can share one. The result type then includes what the extra handlers return, although they never run: give a shared table one return type, or write the handlers in the call, if that matters.

- **Safe at runtime too**: data that lied about its type (an unvalidated payload with an unknown `type`) throws a `TypeError` with the error in `cause`. Only the handlers object's own keys are used, so a tag like `constructor` or `toString` never reaches `Object.prototype`. Pass a plain object: methods of a class instance are inherited, so they compile but are not found. The tag of unvalidated data is looked up as a property name, so `{ type: ['A'] }` calls the handler `A`: validate the payload first.

## `catchTag` - recover one variant {#catchtag}

<<< @/snippets/tagged-errors.ts#catchTag{3,4}

The handled tag is **removed from the error type**. Downstream code no longer has to consider it - the compiler proves it cannot happen.

## `isTagged` - narrow in plain code

<<< @/snippets/tagged-errors.ts#isTagged

## Type utilities

| Type                | Meaning                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| `TagOf<E>`          | the union of `type` literals of `E`                                                                |
| `ByTag<E, K>`       | the member(s) of `E` with `type: K`                                                                |
| `WithoutTag<E, K>`  | the other members: what `catchTag` leaves                                                          |
| `TagHandlers<E, R>` | one handler per tag, each returning `R`: a [set of texts](./messages#users), a map of status codes |
| `ErrOf<typeof fn>`  | the error type of a function, promise or result                                                    |

See [Type utilities](/reference/types).

## Another discriminant: `taggedBy` {#taggedby}

`matchTag`, `catchTag` and `isTagged` read the `type` field. For unions tagged by another field (`_tag` in Effect-style code, `kind`), `taggedBy(key)` returns the same three helpers for that key:

<<< @/snippets/tagged-errors.ts#taggedBy{3}

`catchTag` is a function here (`catchTag(result, tag, handler)`), since the methods on `Ok` / `Err` always read `type`. `TagOf<E, '_tag'>`, `ByTag<E, K, '_tag'>`, `WithoutTag<E, K, '_tag'>` and `TagHandlers<E, R, '_tag'>` take the key as their last type argument.
