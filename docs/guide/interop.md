# Wrapping throwing code

Most APIs throw or reject. Convert them **once, at the edge**, and map the unknown thrown value to a tagged error.

## `Result.try` - synchronous

<<< @/snippets/interop.ts#try{5}

Without a mapper the error type is `Error`: `Error` instances are kept (including from other realms, via `Error.isError` when available); any other thrown value is wrapped in an `Error` with the original as `cause`.

## `Result.fromAsync` - promises

<<< @/snippets/interop.ts#fromAsync

The returned promise **never rejects**. A synchronous throw before the first `await` inside the function is caught too. To chain further async steps on it without an `await` each, wrap it in [`ResultPromise.from`](./async).

## `Result.wrap` / `wrapAsync` - lift a function once

<<< @/snippets/interop.ts#wrap{2}

The wrapped function keeps its parameter list, so it is a drop-in replacement.

::: warning Overloaded and generic functions
Lifting `JSON.parse` directly picks its last overload. Wrap a typed arrow (`(text: string): unknown => JSON.parse(text)`) to control the signature.
:::

## Where to convert

```ts
// ✅ at the boundary, with a precise tagged error
const readConfig = Result.wrapAsync(
  (path: string) => readFile(path, 'utf8'),
  cause => ({ type: 'ConfigUnreadable' as const, cause }),
)

// ❌ in domain code: return err(...) directly instead of throwing and catching
```
