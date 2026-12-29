# Recipes

Each recipe names the tested example in https://github.com/nandordudas/result-ts/tree/main/examples and its docs page under https://result-ts.dev/recipes/. Copy the pattern, not the domain.

## HTTP client: `examples/http.ts`, docs `/recipes/http`

- `Result.fromAsync(() => fetch(url, { signal }), mapper)` with one `AbortSignal.timeout(ms)` deadline (`AbortSignal.any([deadline, callerSignal])`); in the mapper, `deadline.aborted` tells `Timeout` from `Network`.
- Non-2xx: `await res.body?.cancel()`, then `err({ type: 'HttpStatus', status })`.
- Decode `unknown` JSON with `Result.all({ field: check(...) })` or a schema adapter (below).
- Retry only transient variants: a predicate over the error type (`Network`, `Timeout`, 5xx, 429), never over messages.

## Validation (Zod, Valibot, any Standard Schema): `examples/validation.ts`, docs `/recipes/validation`

```ts
import type { StandardSchemaV1 } from '@standard-schema/spec'

type SchemaError = { type: 'SchemaError'; issues: readonly StandardSchemaV1.Issue[] }

// The return type keeps the output type of the schema; without it the value is unknown.
async function validate<S extends StandardSchemaV1>(
  schema: S,
  input: unknown,
): AsyncResult<StandardSchemaV1.InferOutput<S>, SchemaError> {
  const result = await schema['~standard'].validate(input)
  return result.issues ? err({ type: 'SchemaError', issues: result.issues }) : ok(result.value)
}
```

Sync helpers: Zod `schema.safeParse(input)`, Valibot `v.safeParse(schema, input)`, mapped to the same `SchemaError`. Keep dotted issue paths for form fields.

## Database transactions

`Result.rollbackOnErr(run, body)` (since 1.6) commits on Ok, and rolls back on Err and returns it. `body` receives the transaction and returns a promise of a Result:

```ts
// Annotate `tx`, it is not inferred.
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const placed = await Result.rollbackOnErr(
  callback => db.transaction(callback),
  (tx: Tx) =>
    Result.genAsync(async function* () {
      const id = yield* await insertOrder(tx, order)
      yield* await reserveStock(tx, order) // an Err here undoes the insert
      return ok(id)
    }),
)
```

It rejects when the driver throws. To get those errors as a variant, wrap the call in `Result.fromAsync` with a mapper that recognizes the driver's error class and rethrows the rest. (`inTransaction` in `examples/drizzle.ts` is shorter: it maps every throw to `Database`, a bug in the body included.)

- **Drizzle** (`examples/drizzle.ts`, docs `/recipes/drizzle`): as above. The same works for Prisma `$transaction`.
- **Limits of `rollbackOnErr`**: `run` must await the promise of the callback. Synchronous SQLite transactions (expo-sqlite, bun:sqlite, sql.js, also through Drizzle) do not, so their writes **stay** although the Err is returned; use the driver's own transaction and throw inside it. On Postgres, a caught statement error has already aborted the transaction: return an Err after it, or run that statement in a nested transaction or with `ON CONFLICT`. Errors that the driver retries must be thrown, not returned as an Err.
- **Kysely** (`examples/kysely.ts`, docs `/recipes/kysely`): the same with `callback => db.transaction().execute(callback)`. Returning an Err from a plain `execute` callback **commits**. Never `await using` a `startTransaction()` transaction: disposing it throws.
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
