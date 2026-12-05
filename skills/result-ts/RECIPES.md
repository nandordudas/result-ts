# result-ts recipes

Each recipe names the runnable, tested example in the repository's `examples/` folder. Read the example before adapting the pattern.

## Service with a transaction: `examples/transfer.ts`

`Result.genAsync` + `await using tx`. Any `Err` exits early and the transaction's `[Symbol.asyncDispose]` rolls back. Only the last line commits.

```ts
return Result.genAsync(async function* () {
  await using tx = await db.begin()
  const src = yield* await tx.getAccount(from)
  const remaining = yield* debit(src, amount)
  await tx.commit()
  return ok({ from, to, amount })
})
```

The caller recovers one variant: `r.catchTag('AccountNotFound', e => ok(park(e.id)))`.

## File / config loading: `examples/config.ts`

`await using file = yield* await Result.fromAsync(() => open(path), toIoError)` closes the handle on every path. JSON parsing goes through `Result.try`, and field validation is a `Result.gen` returning tagged `Invalid` errors with the field path.

## Several resources, each fallible: `examples/resources.ts`

```ts
return Result.gen(function* () {
  using stack = new DisposableStack()
  const db = stack.use(yield* connect('db'))
  const cache = stack.use(yield* connect('cache')) // Err here → db is closed
  const owned = stack.move() // success: the caller now owns both
  return ok({ db, cache, [Symbol.dispose]: () => owned.dispose() })
})
```

## HTTP client: `examples/http.ts`

- `fetch` inside `Result.fromAsync`, with `AbortSignal.timeout` (+ `AbortSignal.any` for the caller's signal). The rejection mapper tells `Timeout` from `Network` by checking `deadline.aborted`.
- Non-2xx becomes `{ type: 'HttpStatus', status }`, after `res.body?.cancel()`.
- Decode `unknown` into a typed value with `Result.all({ field: check(...) })`.
- Retry only transient variants: `withRetry(attempt, { isRetryable: e => e.type === 'Timeout' || ... })`.

## Forms and controllers: `examples/signup.ts`

- Fail-fast validation: `Result.all({ email: email(v), age: age(v) })`.
- Collect every field error: `Object.values(checked).flatMap(r => r.isErr() ? [r.error] : [])`.
- Controller: `r.match({ ok: 201, err: e => Result.matchTag(e, { InvalidField: 422, EmailTaken: 409, Unavailable: 503 }) })`.

## Worker / postMessage boundary: `examples/worker.ts`

The worker posts `{ id, result: r.toJSON() }`. The client matches replies to requests with `Promise.withResolvers` and a `Map<id, resolve>`, then validates with `Result.isJSON` before `Result.fromJSON`. A malformed reply becomes `{ type: 'Protocol' }`; a worker crash or dispose turns every pending call into a tagged `Err`.
