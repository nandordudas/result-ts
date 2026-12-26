---
description: 'Drizzle transactions that commit on Ok and roll back on Err, with the Err as a typed value.'
---

# Drizzle transactions

[Drizzle](https://orm.drizzle.team) rolls a transaction back when its callback throws (or calls `tx.rollback()`). `inTransaction` bridges that to Results: **Ok commits, Err rolls back**, and the caller gets the `Err` as a typed value instead of an exception.

## The bridge

<<< @/../examples/drizzle.ts#bridge

- The body returns an `AsyncResult`. On `Err`, the helper remembers it and calls `tx.rollback()` (which throws inside Drizzle), then returns the remembered `Err`.
- A real driver error (constraint violation, connection loss, bad SQL) also rolls back, and becomes `{ type: 'Database', cause }`.

## A transfer

<<< @/../examples/drizzle.ts#transfer

Every check inside the body is a typed failure. Writes made before an `Err` are rolled back by the database, not by hand.

::: tip Same pattern for other drivers
The bridge only relies on "throw inside the callback → rollback". Prisma's `$transaction`, Kysely's `transaction().execute` (see the [Kysely recipe](./kysely)) and `node-postgres` with `BEGIN` / `ROLLBACK` work the same way. For a hand-written transaction object, see the [`await using` recipe](./transaction).
:::

## Source

Tested against [PGlite](https://pglite.dev) (Postgres compiled to WASM, in process: no server needed) in [`examples/drizzle.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/drizzle.test.ts):

<<< @/../examples/drizzle.ts
