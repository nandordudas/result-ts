---
description: 'Send results over JSON, workers and postMessage, rebuild them safely, and keep internal errors away from clients.'
---

# Serialization

`Ok` and `Err` are class instances. Structured clone (workers, `postMessage`, `BroadcastChannel`), `JSON.stringify` and network transport keep the **data** but lose the **methods** - so convert explicitly at the boundary.

## Sending

<<< @/snippets/serialization.ts#send

`toJSON()` returns `{ ok: true, value }` or `{ ok: false, error }`. `JSON.stringify(result)` calls it automatically.

## Receiving

<<< @/snippets/serialization.ts#receive{2,3}

- `Result.isJSON(x)` checks the **shape** (`ok` plus an own `value` / `error`; inherited properties do not count). A lone `{ ok: true }` or `{ ok: false }` passes too: JSON has no `undefined`, so that is how `ok()` arrives.
- `Result.fromJSON(x)` rebuilds a real `Ok` / `Err`; it throws `TypeError` on a malformed shape.

::: warning Validate the payload
`fromJSON` checks the shape, not the types of `value` / `error`. If the sender is not trusted, validate the payload (e.g. with your schema library) before using it.
:::

## Sending errors to clients

`toJSON()` serializes the **whole** error, including a `cause` you kept for debugging. A driver error's enumerable fields (constraint and table names, the offending row values, sometimes personal data) then reach the client. Map internal errors to a public shape at the boundary:

<<< @/snippets/serialization.ts#public{6,11}

Log the original `Err` (with its `cause`) on the server; send only the mapped one. The same applies to `UnwrapError`, whose `cause` is the full payload.

::: tip Tagged errors serialize; `Error` instances don't
`JSON.stringify(new Error('x'))` is `{}`. A tagged error keeps the fields that are plain data themselves:

- **In JSON**, a `cause` that is an `Error` arrives as `{}`, or with only its enumerable fields, and a `Date` as a string.
- **Structured clone** keeps a `Date`, and the message and stack of an `Error`, but not a class of your own or the fields added to it: a `TypeError` stays one, a `class DbError extends Error` becomes an `Error`. A function anywhere in the payload makes `postMessage` throw a `DataCloneError`.

So keep `cause` for the log, and copy what the receiver needs into fields of its own.
:::

The [worker threads recipe](/recipes/workers) applies this end to end.

If most of your results cross a boundary, [the mini entry](./mini) has results that are plain objects from the start.
