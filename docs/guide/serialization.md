# Serialization

`Ok` and `Err` are class instances. Structured clone (workers, `postMessage`, `BroadcastChannel`), `JSON.stringify` and network transport keep the **data** but lose the **methods** - so convert explicitly at the boundary.

## Sending

<<< @/snippets/serialization.ts#send

`toJSON()` returns `{ ok: true, value }` or `{ ok: false, error }`. `JSON.stringify(result)` calls it automatically.

## Receiving

<<< @/snippets/serialization.ts#receive{2,3}

- `Result.isJSON(x)` checks the **shape** (`ok` plus `value` / `error`).
- `Result.fromJSON(x)` rebuilds a real `Ok` / `Err`; it throws `TypeError` on a malformed shape.

::: warning Validate the payload
`fromJSON` checks the shape, not the types of `value` / `error`. If the sender is not trusted, validate the payload (e.g. with your schema library) before using it.
:::

::: tip Tagged errors serialize; `Error` instances don't
`JSON.stringify(new Error('x'))` is `{}`. Plain tagged errors keep every field across the boundary.
:::

The [worker threads recipe](/recipes/workers) applies this end to end.
