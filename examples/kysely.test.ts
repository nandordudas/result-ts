import { PGlite } from '@electric-sql/pglite'
import { err, ok } from '@nandordudas/result-ts'
import { Kysely, PGliteDialect, sql } from 'kysely'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { inTransaction, transfer } from './kysely.ts'
import type { Database } from './kysely.ts'

let db: Kysely<Database>
const locked: unknown[] = [] // the ids of locked rows, in order

beforeAll(async () => {
  db = new Kysely<Database>({
    dialect: new PGliteDialect({ pglite: new PGlite() }), // in-process Postgres (WASM)
    log: ({ query }) => {
      if (query.sql.endsWith('for update')) locked.push(...query.parameters)
    },
  })
  await db.schema
    .createTable('accounts')
    .addColumn('id', 'text', column => column.primaryKey())
    .addColumn('owner', 'text', column => column.notNull())
    .addColumn('balance', 'integer', column => column.notNull())
    .execute()
})

afterAll(async () => {
  await db.destroy()
})

beforeEach(async () => {
  await db.deleteFrom('accounts').execute()
  await db
    .insertInto('accounts')
    .values([
      { id: 'a', owner: 'Ada', balance: 100 },
      { id: 'b', owner: 'Bob', balance: 0 },
    ])
    .execute()
})

const balances = async () =>
  Object.fromEntries((await db.selectFrom('accounts').selectAll().execute()).map(r => [r.id, r.balance]))

describe('transfer with Kysely', () => {
  it('commits on Ok', async () => {
    const receipt = { from: 'a', to: 'b', amount: 30 }
    expect((await transfer(db, receipt)).unwrap()).toStrictEqual(receipt)
    expect(await balances()).toStrictEqual({ a: 70, b: 30 })
  })

  it('locks in the same order in both directions, and a self-transfer nets to zero', async () => {
    for (const [from, to] of [
      ['a', 'b'],
      ['b', 'a'],
      ['a', 'a'],
    ] as const) {
      locked.length = 0
      expect((await transfer(db, { from, to, amount: 10 })).unwrap()).toStrictEqual({ from, to, amount: 10 })
      expect(locked).toStrictEqual([from, to].toSorted())
    }
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })

  it('insufficient funds, unknown account and invalid amount are typed, and change nothing', async () => {
    expect((await transfer(db, { from: 'a', to: 'b', amount: 500 })).unwrapErr()).toStrictEqual({
      type: 'InsufficientFunds',
      id: 'a',
      balance: 100,
      amount: 500,
    })
    expect((await transfer(db, { from: 'a', to: 'zzz', amount: 1 })).unwrapErr()).toStrictEqual({
      type: 'AccountNotFound',
      id: 'zzz',
    })
    expect((await transfer(db, { from: 'a', to: 'b', amount: -1 })).unwrapErr().type).toBe('InvalidAmount')
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })

  it('a write before the Err is rolled back', async () => {
    const r = await inTransaction(db, async trx => {
      await trx.updateTable('accounts').set({ balance: 999 }).execute()
      return err({ type: 'Stop' })
    })
    expect(r.unwrapErr()).toStrictEqual({ type: 'Stop' })
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })

  it('driver errors become { type: "Database" } and roll back', async () => {
    const r = await inTransaction(db, async trx => {
      await trx.updateTable('accounts').set({ balance: 1 }).execute()
      await sql`select * from missing_table`.execute(trx)
      return ok(1)
    })
    expect(r.unwrapErr()).toMatchObject({ type: 'Database' })
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })
})
