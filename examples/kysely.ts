// Database transactions with Kysely. Each step returns a Result; the first Err rolls the real
// database transaction back and is returned to the caller as a typed value. Driver errors
// become { type: 'Database' } instead of escaping as exceptions.
import type { Kysely, Selectable, Transaction } from 'kysely'

import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

/** `T` with an `id`; distributes over unions. */
type Identified<T, Id = string> = T & { id: Id }

/** The tables Kysely derives its query types from. */
export interface Database {
  accounts: { id: string; owner: string; balance: number }
}

/** Every expected way a transfer can fail. */
export type TransferError =
  | Identified<
      | { type: 'AccountNotFound' }
      | { type: 'InsufficientFunds'; balance: number; amount: number }
    >
  | { type: 'InvalidAmount'; amount: number }

/** A driver error: constraint violation, lost connection, bad SQL. */
export type DatabaseError = { type: 'Database'; cause: unknown }

// #region bridge
/**
 * Runs `body` in a transaction. Ok → commit; Err → rollback and return the Err;
 * a thrown driver error → rollback and { type: 'Database' }.
 */
export async function inTransaction<DB, T, E>(
  db: Kysely<DB>,
  body: (trx: Transaction<DB>) => AsyncResult<T, E>,
): AsyncResult<T, E | DatabaseError> {
  let failed: Result<never, E> | undefined
  const committed = await Result.fromAsync(
    () =>
      db.transaction().execute(async trx => {
        const result = await body(trx)
        if (!result.ok) failed = err(result.error)
        return result.unwrap() // throws on Err, and a throw is what makes Kysely roll back
      }),
    (cause): DatabaseError => ({ type: 'Database', cause }),
  )
  return failed ?? committed
}
// #endregion bridge

// #region find
/** Reads and locks one account. */
async function findAccount(
  trx: Transaction<Database>,
  id: string,
): AsyncResult<Selectable<Database['accounts']>, TransferError> {
  const row = await trx
    .selectFrom('accounts')
    .selectAll()
    .where('id', '=', id)
    .forUpdate() // locks the row: a concurrent transfer cannot spend the same balance
    .executeTakeFirst()
  return row ? ok(row) : err({ type: 'AccountNotFound', id })
}
// #endregion find

// #region transfer
/** Moves `amount` between two accounts, all or nothing. */
export function transfer(db: Kysely<Database>, { from, to, amount }: { from: string; to: string; amount: number }) {
  return inTransaction(db, trx =>
    Result.genAsync(async function* () {
      if (!Number.isInteger(amount) || amount <= 0) return err({ type: 'InvalidAmount', amount })
      const source = yield* await findAccount(trx, from)
      const target = yield* await findAccount(trx, to)
      if (source.balance < amount)
        return err({ type: 'InsufficientFunds', id: from, balance: source.balance, amount })

      await trx
        .updateTable('accounts')
        .set(eb => ({ balance: eb('balance', '-', amount) }))
        .where('id', '=', from)
        .execute()
      await trx
        .updateTable('accounts')
        .set(eb => ({ balance: eb('balance', '+', amount) }))
        .where('id', '=', to)
        .execute()
      return ok({ from: source.id, to: target.id, amount })
    }),
  )
}
// #endregion transfer
