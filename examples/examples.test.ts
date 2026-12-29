import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { loadConfig } from './config.ts'
import { handleRequest, openServices } from './resources.ts'
import { Db, describeError, transfer, transferOrPark } from './transfer.ts'

describe('transfer (await using + genAsync)', () => {
  it('commits on success', async () => {
    const db = new Db({ alice: 100, bob: 0 })
    const r = await transfer(db, { from: 'alice', to: 'bob', amount: 30 })
    expect(r.unwrap()).toStrictEqual({ from: 'alice', to: 'bob', amount: 30 })
    expect(Object.fromEntries(db.accounts)).toStrictEqual({ alice: 70, bob: 30 })
    expect(db.log).toStrictEqual(['begin', 'commit'])
  })

  it('rolls back on insufficient funds; balances untouched', async () => {
    const db = new Db({ alice: 10, bob: 0 })
    const r = await transfer(db, { from: 'alice', to: 'bob', amount: 30 })
    expect(r.match({ ok: () => '', err: describeError })).toBe('account alice has 10, needs 30')
    expect(Object.fromEntries(db.accounts)).toStrictEqual({ alice: 10, bob: 0 })
    expect(db.log).toStrictEqual(['begin', 'rollback'])
  })

  it('rolls back on unknown account', async () => {
    const db = new Db({ alice: 10 })
    const r = await transfer(db, { from: 'alice', to: 'carol', amount: 5 })
    expect(describeError(r.unwrapErr())).toBe('account carol does not exist')
    expect(db.log).toStrictEqual(['begin', 'rollback'])
  })

  it('a self-transfer leaves the balance unchanged', async () => {
    const db = new Db({ alice: 100 })
    const r = await transfer(db, { from: 'alice', to: 'alice', amount: 30 })
    expect(r.ok).toBe(true)
    expect(Object.fromEntries(db.accounts)).toStrictEqual({ alice: 100 })
  })

  it('invalid amount fails before a transaction is opened', async () => {
    const db = new Db({ alice: 10, bob: 0 })
    const r = await transfer(db, { from: 'alice', to: 'bob', amount: -5 })
    expect(describeError(r.unwrapErr())).toBe('invalid amount: -5')
    expect(db.log).toStrictEqual([])
  })
})

describe('loadConfig (await using FileHandle + genAsync + Result.all)', () => {
  let dir = ''
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'result-ts-'))
  })
  afterAll(async () => {
    await rm(dir, { recursive: true })
  })
  const file = async (name: string, content: string) => {
    const path = join(dir, name)
    await writeFile(path, content)
    return path
  }

  it('loads a valid file', async () => {
    const r = await loadConfig(await file('ok.json', '{"name":"api","ports":[80,443]}'))
    expect(r.unwrap()).toStrictEqual({ name: 'api', ports: [80, 443] })
  })

  it('missing file → Io error', async () => {
    const e = (await loadConfig(join(dir, 'missing.json'))).unwrapErr()
    expect(e.type).toBe('Io')
    expect(e.type === 'Io' && (e.cause as NodeJS.ErrnoException).code).toBe('ENOENT')
  })

  it('reading a directory → Io error (file was opened, then closed by await using)', async () => {
    const e = (await loadConfig(dir)).unwrapErr()
    expect(e.type).toBe('Io')
  })

  it('bad JSON → Syntax error', async () => {
    const e = (await loadConfig(await file('bad.json', '{nope'))).unwrapErr()
    expect(e.type).toBe('Syntax')
  })

  it('validation errors point at the field', async () => {
    const cases: [string, string][] = [
      ['[]', '$'],
      ['{"name":""}', 'name'],
      ['{"name":"x","ports":"80"}', 'ports'],
      ['{"name":"x","ports":[80,70000,-1]}', 'ports[1]'],
    ]
    await Promise.all(
      cases.map(async ([content, field], i) => {
        const e = (await loadConfig(await file(`v${i}.json`, content))).unwrapErr()
        expect(e.type === 'Invalid' && e.field, content).toBe(field)
      }),
    )
  })
})

describe('openServices (DisposableStack + gen)', () => {
  it('success: caller owns all connections, `using` closes them in reverse order', () => {
    const log: string[] = []
    {
      using services = openServices(log).unwrap()
      log.push(`use ${services.cache.target}`)
    }
    expect(log).toStrictEqual([
      'open db',
      'open cache',
      'open queue',
      'use cache',
      'close queue',
      'close cache',
      'close db',
    ])
  })

  it('partial failure: already-opened connections are closed, nothing leaks', () => {
    const log: string[] = []
    const r = openServices(log, new Set(['queue']))
    expect(r.unwrapErr()).toStrictEqual({ type: 'ConnectFailed', target: 'queue' })
    expect(log).toStrictEqual(['open db', 'open cache', 'close cache', 'close db'])
  })
})

describe('handleRequest (nested using across gen boundaries)', () => {
  it('success: services closed before the span ends', () => {
    const log: string[] = []
    expect(handleRequest(log).unwrap()).toBe('200 OK')
    expect(log.map(l => l.replace(/ \(\d+ms\)$/, ''))).toStrictEqual([
      'span start handleRequest',
      'open db',
      'open cache',
      'open queue',
      'query db',
      'close queue',
      'close cache',
      'close db',
      'span end handleRequest',
    ])
  })

  it('failure: span still ends', () => {
    const log: string[] = []
    const r = handleRequest(log, new Set(['db']))
    expect(r.isErr()).toBe(true)
    expect(log.map(l => l.replace(/ \(\d+ms\)$/, ''))).toStrictEqual([
      'span start handleRequest',
      'span end handleRequest',
    ])
  })
})

describe('transferOrPark (catchTag)', () => {
  it('unknown destination is recovered as a parked payment', async () => {
    const db = new Db({ alice: 10 })
    const r = await transferOrPark(db, { from: 'alice', to: 'carol', amount: 5 })
    expect(r.unwrap()).toStrictEqual({ parked: true, missing: 'carol', amount: 5 })
    expect(db.log).toStrictEqual(['begin', 'rollback'])
  })

  it.each(['carol', 'bob'])('an unknown sender is an error, not a payment to park (to %s)', async to => {
    const db = new Db({ bob: 10 })
    const r = await transferOrPark(db, { from: 'carol', to, amount: 5 })
    expect(r.unwrapErr()).toStrictEqual({ type: 'AccountNotFound', id: 'carol' })
  })

  it('other errors pass through', async () => {
    const db = new Db({ alice: 1, bob: 0 })
    const r = await transferOrPark(db, { from: 'alice', to: 'bob', amount: 5 })
    expect(r.unwrapErr().type).toBe('InsufficientFunds')
  })
})
