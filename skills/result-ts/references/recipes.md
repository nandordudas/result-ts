# Recipes

Each recipe names the tested example in https://github.com/nandordudas/result-ts/tree/main/examples and its docs page under https://nandordudas.github.io/result-ts/recipes/. Copy the pattern, not the domain.

## HTTP client: `examples/http.ts`, docs `/recipes/http`

- `Result.fromAsync(() => fetch(url, { signal }), mapper)` with one `AbortSignal.timeout(ms)` deadline (`AbortSignal.any([deadline, callerSignal])`); in the mapper, `deadline.aborted` tells `Timeout` from `Network`.
- Non-2xx: `await res.body?.cancel()`, then `err({ type: 'HttpStatus', status })`.
- Decode `unknown` JSON with `Result.all({ field: check(...) })` or a schema adapter (below).
- Retry only transient variants: a predicate over the error type (`Network`, `Timeout`, 5xx, 429), never over messages.

## Validation (Zod, Valibot, any Standard Schema): `examples/validation.ts`, docs `/recipes/validation`

```ts
async function validate<S extends StandardSchemaV1>(schema: S, input: unknown) {
  const result = await schema['~standard'].validate(input)
  return result.issues ? err({ type: 'SchemaError', issues: result.issues }) : ok(result.value)
}
```

Sync helpers: Zod `schema.safeParse(input)`, Valibot `v.safeParse(schema, input)`, mapped to the same `SchemaError`. Keep dotted issue paths for form fields.

## Database transactions

- **Drizzle** (`examples/drizzle.ts`, docs `/recipes/drizzle`): `inTransaction(db, tx => Result.genAsync(…))`. Ok commits; on Err, remember it, call `tx.rollback()` (throws inside Drizzle), return the remembered Err; a thrown driver error becomes `{ type: 'Database', cause }`. The same bridge works for Prisma `$transaction` and Kysely.
- **Kysely** (`examples/kysely.ts`, docs `/recipes/kysely`): the same `inTransaction(db, trx => …)`, but there is no `trx.rollback()`: remember the Err, then `return result.unwrap()` inside `db.transaction().execute(…)`; the throw rolls back. Never `await using` a `startTransaction()` transaction: disposing it throws.
- **Own transaction object** (`examples/transfer.ts`, docs `/recipes/transaction`): implement `[Symbol.asyncDispose]` as "roll back unless committed" and `await using tx = await db.begin()` inside `Result.genAsync`; call `commit()` as the last step.

## Files: `examples/files.ts`, docs `/recipes/files`

- Map `NodeJS.ErrnoException.code` once: `ENOENT` → `NotFound`, `EACCES` / `EPERM` → `PermissionDenied`, `EEXIST` → `AlreadyExists`, `ENOTDIR` → `NotADirectory`, else `Io` with the code.
- Atomic write: temp file + `fsync` + `rename`, with the temp file as an `AsyncDisposable` that deletes itself unless committed, and the `FileHandle` as `await using`.

## Workers and message ports

- **Browser Web Workers / MessagePort** (`examples/browser/rpc.ts`, docs `/recipes/browser-worker`): the worker posts `{ id, result: r.toJSON() }`; the client keeps `resolve` per id via `Promise.withResolvers`, validates with `Result.isJSON`, adds a timeout, and fails pending calls with `{ type: 'Closed' }` on dispose.
- **Node `worker_threads`** (`examples/worker.ts`, docs `/recipes/workers`): same protocol; a worker `error` event fails every pending call.

## UI

- **React** (`examples/react/`, docs `/recipes/react`): a hook keeps `{ status: 'loading' } | { status: 'done'; result }` and aborts the previous request (`AbortController`) when inputs change; render with `result.match` + `Result.matchTag`.
- **Vue** (`examples/vue/`, docs `/recipes/vue`): a composable with a `shallowRef` state and a run counter that drops superseded responses; expose `data` and `error` as computed refs.
- **jQuery** (`examples/browser/jquery.ts`, docs `/recipes/jquery`): `Result.fromAsync(() => $.ajax({ url, dataType: 'json' }), mapper)`; jqXHR `status` 0 → `Network`, 2xx → `Parse`, else `Http`.
- **Forms and controllers** (`examples/signup.ts`, docs `/recipes/forms`): fail-fast with `Result.all({ … })`, or collect every field error with `flatMap(r => r.isErr() ? [r.error] : [])`; map each variant to a status code with `matchTag`.
