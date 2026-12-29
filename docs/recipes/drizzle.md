---
description: 'Drizzle transactions that commit on Ok and roll back on Err, with the Err as a typed value.'
---

# Drizzle transactions

[Drizzle](https://orm.drizzle.team) rolls a transaction back when its callback throws (or calls `tx.rollback()`). `inTransaction` bridges that to Results: **Ok commits, Err rolls back**, and the caller gets the `Err` as a typed value instead of an exception.

## The bridge

<<< @/../examples/drizzle.ts#bridge

- The body returns an `AsyncResult`. On `Err`, [`rollbackOnErr`](/reference/api#rollbackonerr) throws inside Drizzle, which rolls back, and gives the caller that `Err`.
- A real driver error (constraint violation, connection loss, bad SQL) also rolls back, and becomes `{ type: 'Database', cause }`.

## A transfer

<<< @/../examples/drizzle.ts#transfer

Every check inside the body is a typed failure. Writes made before an `Err` are rolled back by the database, not by hand. `lockAccounts` takes the row locks in one fixed order. In the order of the caller, a transfer from A to B and one from B to A could each hold the row the other needs, and the database would abort one of them.

::: tip Same pattern for other drivers
`rollbackOnErr` relies on a driver that awaits the callback and rolls back when it throws, as in Prisma's `$transaction` and Kysely's `transaction().execute` (see the [Kysely recipe](./kysely)). For a hand-written transaction object, see the [`await using` recipe](./transaction).
:::

::: danger Not with synchronous SQLite
Drizzle on expo-sqlite, bun:sqlite or sql.js commits before an async callback has finished: the writes **stay**, although the caller gets the `Err`. better-sqlite3 does not take an async callback either. [What to do instead](/reference/api#rollbackonerr).
:::

On Postgres, a statement that fails aborts the whole transaction, also when you turn its error into a value. Return an `Err` after it, or run it in a nested `tx.transaction(…)` or with `onConflictDoNothing()`.

## Source

Tested against [PGlite](https://pglite.dev) (Postgres compiled to WASM, in process: no server needed) in [`examples/drizzle.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/drizzle.test.ts):

<<< @/../examples/drizzle.ts
