---
description: 'Kysely transactions that commit on Ok and roll back on Err, with the Err as a typed value.'
---

# Kysely transactions

[Kysely](https://kysely.dev) rolls a transaction back when the callback of `transaction().execute()` throws. `inTransaction` bridges that to Results: **Ok commits, Err rolls back**, and the caller gets the `Err` as a typed value instead of an exception.

## The bridge

<<< @/../examples/kysely.ts#bridge

- The body returns an `AsyncResult`. On `Err`, [`rollbackOnErr`](/reference/api#rollbackonerr) throws inside Kysely, which rolls back, and gives the caller that `Err`.
- A real driver error (constraint violation, connection loss, bad SQL) also rolls back, and becomes `{ type: 'Database', cause }`.
- It is generic over the database type, so one helper serves every table.

## A step that can fail

<<< @/../examples/kysely.ts#find

`executeTakeFirst` returns `undefined` for a missing row, which becomes a typed `Err`. Prefer it to `executeTakeFirstOrThrow` here: a missing account is an expected failure, not a defect.

## A transfer

<<< @/../examples/kysely.ts#transfer

Writes made before an `Err` are rolled back by the database, not by hand. `lockAccounts` takes the row locks in one fixed order. In the order of the caller, a transfer from A to B and one from B to A could each hold the row the other needs, and the database would abort one of them.

On Postgres, a statement that fails aborts the whole transaction, also when you turn its error into a value: return an `Err` after it, or use `onConflict`. More limits are in the [API reference](/reference/api#rollbackonerr).

::: warning Controlled transactions and `await using`
Do not declare a transaction from `db.startTransaction()` with `await using`: disposing it throws instead of rolling back. Use the bridge above, or wrap it in an object of your own as in the [`await using` recipe](./transaction).
:::

## Source

Tested against [PGlite](https://pglite.dev) (Postgres compiled to WASM, in process: no server needed) through Kysely's built-in `PGliteDialect` in [`examples/kysely.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/kysely.test.ts):

<<< @/../examples/kysely.ts
