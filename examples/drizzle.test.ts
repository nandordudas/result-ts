import { PGlite } from '@electric-sql/pglite'
import { err, ok } from '@nandordudas/result-ts'
import { drizzle } from 'drizzle-orm/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { accounts, inTransaction, transfer } from './drizzle.ts'
import type { Db } from './drizzle.ts'

let client: PGlite
let db: Db
const locked: unknown[] = [] // the ids of locked rows, in order

beforeAll(async () => {
  client = new PGlite() // in-process Postgres (WASM): no server needed
  db = drizzle({
    client,
    logger: {
      logQuery: (query, params) => {
        if (query.endsWith('for update')) locked.push(...params)
      },
    },
  })
  await client.exec('create table accounts (id text primary key, owner text not null, balance integer not null)')
})

beforeEach(async () => {
  await db.delete(accounts)
  await db.insert(accounts).values([
    { id: 'a', owner: 'Ada', balance: 100 },
    { id: 'b', owner: 'Bob', balance: 0 },
  ])
})

afterAll(async () => {
  await client.close()
})

const balances = async () => Object.fromEntries((await db.select().from(accounts)).map(r => [r.id, r.balance]))

describe('transfer with Drizzle', () => {
  it('commits on Ok', async () => {
    expect((await transfer(db, { from: 'a', to: 'b', amount: 30 })).unwrap()).toStrictEqual({
      from: 'a',
      to: 'b',
      amount: 30,
    })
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

  it('Err rolls the database transaction back', async () => {
    expect((await transfer(db, { from: 'a', to: 'b', amount: 500 })).unwrapErr()).toStrictEqual({
      type: 'InsufficientFunds',
      id: 'a',
      balance: 100,
      amount: 500,
    })
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })

  it('a write before the Err is rolled back too', async () => {
    const r = await inTransaction(db, async tx => {
      await tx.update(accounts).set({ balance: 999 })
      return err({ type: 'Stop' })
    })
    expect(r.unwrapErr()).toStrictEqual({ type: 'Stop' })
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })

  it('unknown account and invalid amount are typed', async () => {
    expect((await transfer(db, { from: 'a', to: 'zzz', amount: 1 })).unwrapErr()).toStrictEqual({
      type: 'AccountNotFound',
      id: 'zzz',
    })
    expect((await transfer(db, { from: 'a', to: 'b', amount: -1 })).unwrapErr().type).toBe('InvalidAmount')
  })

  it('driver errors become { type: "Database" } and roll back', async () => {
    const r = await inTransaction(db, async tx => {
      await tx.update(accounts).set({ balance: 1 })
      await tx.execute('select * from missing_table')
      return ok(1)
    })
    expect(r.unwrapErr()).toMatchObject({ type: 'Database' })
    expect(await balances()).toStrictEqual({ a: 100, b: 0 })
  })
})
