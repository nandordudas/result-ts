---
description: 'Compiler errors and surprises you may meet with result-ts, by message or symptom, each with a short fix.'
---

# Troubleshooting

Look up the message or symptom you see. Each entry has a short fix and a link to the full explanation.

## TS2775: Assertions require every name in the call target to be declared {#ts2775}

You called `assertOk` or `assertErr` through an object without a type annotation. TypeScript narrows only when the function is called by a declared name:

```ts
const helpers = { assertOk }
helpers.assertOk(r) // [!code error]

assertOk(r) // import it and call it directly
```

More in [Assertions & guards](./assertions#assertok-asserterr).

## TS2683: `this` implicitly has type `any` {#ts2683}

A `function* () {…}` has its own `this`, also inside a class method. Pass yours as the first argument (**since 1.9**):

```ts
return Result.gen(this, function* () {
  return ok(yield* this.find(id))
})
```

More in [Generators](./generators#this).

## TS2684: The `this` context of type `void` is not assignable {#ts2684}

You call a function from `Result.wrap` or `Result.wrapAsync` on its own, and the original declares a `this`. It would fail at runtime, so keep the object (**checked since 1.9**):

```ts
const safeQuery = Result.wrapAsync(client.query) // query(this: Client, sql: string)
safeQuery('select 1') // [!code error]

const safeQuery = Result.wrapAsync((sql: string) => client.query(sql)) // ✓
```

More in [Wrapping throwing code](./interop).

## TS2322: `return r` does not compile after `if (!r.ok)` {#return-r}

`r` is still an `Err` of the **old** value type, and your function returns another one. Return the error in a new `Err`:

```ts
function nameOf(id: string): Result<string, NotFound> {
  const r = findUser(id) // Result<User, NotFound>
  if (!r.ok) return err(r.error) // not `return r`
  return ok(r.value.name)
}
```

[`map` and `andThen`](./transforming) and [`Result.gen`](./generators) do this for you.

## TS2345, TS2322: a callback of `andThen` or `orElse` returns two different errors {#two-errors}

TypeScript takes the error type of a synchronous `andThen` or `orElse` from the first branch and rejects the others. Name the type the callback returns:

```ts
type Invalid = { type: 'Negative' } | { type: 'Zero' }

r.andThen(n => (n > 0 ? ok(n) : err({ type: n < 0 ? 'Negative' : 'Zero' }))) // ✓ one err
r.andThen(n => (n > 0 ? ok(n) : n < 0 ? err({ type: 'Negative' }) : err({ type: 'Zero' }))) // [!code error]

r.andThen((n): Result<number, Invalid> => (n > 0 ? ok(n) : n < 0 ? err({ type: 'Negative' }) : err({ type: 'Zero' }))) // ✓
```

[`Result.gen`](./generators) and the methods of [`ResultPromise`](./async) collect the errors of all branches without it.

## TS2769: No overload matches this call, at `matchTag` {#ts2769}

The last lines of the message name the handler:

- `Property 'X' is missing`: the error can be an `X`, and there is no handler for it.
- `'X' does not exist in type 'TagHandlers<…>'`: the error can never be an `X`. Delete the handler, or correct its spelling. **Since 1.8.**

More in [Tagged errors](./tagged-errors#matchtag).

## The value is a promise: `Ok(Promise { … })` {#ok-promise}

You passed an async function to a synchronous helper. A later rejection is then not caught either.

| Instead of                  | Write                                           |
| --------------------------- | ----------------------------------------------- |
| `Result.try(async () => …)` | `await Result.fromAsync(async () => …)`         |
| `Result.wrap(asyncFn)`      | `Result.wrapAsync(asyncFn)`                     |
| `r.map(async v => …)`       | `await ResultPromise.from(r).map(async v => …)` |

More in [Wrapping throwing code](./interop) and [Async chaining](./async#starting-from-a-sync-result).

## `Result.all` gives an array of unions instead of a tuple {#lost-tuple}

`Promise.all` is written inside the call. Give its result a name first:

```ts
const results = await Promise.all([getUser(), getTeam()])
Result.all(results) // Result<[User, Team], …>
```

More in [Running steps in parallel](./collections#parallel).

## An error whose message is `result-ts:unwrap`, or another key {#keys}

The library threw it. The key names the call, and `cause` holds the unexpected error or value. For readable sentences, turn on the texts once when your application starts:

```ts
setMessages(await import('@nandordudas/result-ts/messages'))
```

Errors of [the mini entry](./mini) always show their key.

If `result-ts:unwrap` is in the log of a database driver although nobody called `unwrap()`, it is [`rollbackOnErr`](/reference/api#rollbackonerr) rolling a transaction back. More in [Error messages](./messages#keys).
