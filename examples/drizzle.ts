// Database transactions with Drizzle ORM. Each step returns a Result; the first Err rolls the
// real database transaction back and is returned to the caller as a typed value. Driver errors
// become { type: 'Database' } instead of escaping as exceptions.
import { eq, sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import type { PgliteDatabase } from 'drizzle-orm/pglite'

import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult, ByTag } from '@nandordudas/result-ts'

export const accounts = pgTable('accounts', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  balance: integer('balance').notNull(),
})

/** The database handle; swap in the type of your own driver. */
export type Db = PgliteDatabase
/** The handle Drizzle passes to a transaction callback. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** Every way a transfer can fail. */
export type TransferError =
  | { type: 'AccountNotFound'; id: string }
  | { type: 'InsufficientFunds'; id: string; balance: number; amount: number }
  | { type: 'InvalidAmount'; amount: number }
  | { type: 'Database'; cause: unknown }

// #region bridge
/**
 * Runs `body` in a transaction. Ok → commit; Err → rollback and return the Err;
 * a thrown driver error → rollback and { type: 'Database' }.
 */
export async function inTransaction<T, E>(
  db: Db,
  body: (tx: Tx) => AsyncResult<T, E>,
): AsyncResult<T, E | ByTag<TransferError, 'Database'>> {
  const outcome = await Result.fromAsync(
    () => Result.rollbackOnErr(callback => db.transaction(callback), body),
    cause => ({ type: 'Database', cause }),
  )
  return outcome.andThen(result => result) // Result<Result<T, E>, Database> → Result<T, E | Database>
}
// #endregion bridge

/** Reads and locks one account. */
const findAccount = async (tx: Tx, id: string): AsyncResult<typeof accounts.$inferSelect, TransferError> => {
  // for('update') locks the row: a concurrent transfer cannot spend the same balance
  const [row] = await tx.select().from(accounts).where(eq(accounts.id, id)).for('update')
  return row ? ok(row) : err({ type: 'AccountNotFound', id })
}

// #region transfer
/** Locks both accounts, always in the order of their ids: opposite transfers (a → b, b → a) cannot deadlock. */
function lockAccounts(tx: Tx, from: string, to: string) {
  return Result.genAsync(async function* () {
    const [low, high] = from < to ? [from, to] : [to, from]
    const first = yield* await findAccount(tx, low)
    const second = yield* await findAccount(tx, high)
    return ok(from < to ? { source: first, target: second } : { source: second, target: first })
  })
}

/** Moves `amount` between two accounts, all or nothing. */
export function transfer(db: Db, { from, to, amount }: { from: string; to: string; amount: number }) {
  return inTransaction(db, tx =>
    Result.genAsync(async function* () {
      if (!Number.isInteger(amount) || amount <= 0) return err({ type: 'InvalidAmount', amount })
      const { source, target } = yield* await lockAccounts(tx, from, to)
      if (source.balance < amount)
        return err({ type: 'InsufficientFunds', id: from, balance: source.balance, amount })

      await tx
        .update(accounts)
        .set({ balance: sql`${accounts.balance} - ${amount}` })
        .where(eq(accounts.id, from))
      await tx
        .update(accounts)
        .set({ balance: sql`${accounts.balance} + ${amount}` })
        .where(eq(accounts.id, to))
      return ok({ from: source.id, to: target.id, amount })
    }),
  )
}
// #endregion transfer
