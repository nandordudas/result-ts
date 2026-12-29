import { err, ok, ResultPromise } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'

import { ConnectionError, PlainTeams, Teams } from './decorated.ts'
import type { Db, InvalidJson, NotFound } from './decorated.ts'
import { catching, catchingAsync, retrying, tapErr } from './decorators.ts'
import { LosesTheError, ReturnsTheError } from './wrap-decorator.ts'

let warn: MockInstance<typeof console.warn>
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

const ada = { id: 'a', name: 'Team A' }

/** A database that throws `thrown` for the first `failures` calls. */
const database = (failures = 0, thrown: Error = new ConnectionError('lost')) => {
  let calls = 0
  return vi.fn<Db['find']>(async id => {
    calls++
    if (calls <= failures) throw thrown
    return id === 'a' ? ada : undefined
  })
}

it('catching turns the expected throw into an Err and lets a bug through', () => {
  const teams = new Teams({ find: database() })
  expect(teams.parse('[1]')).toEqual(ok([1]))
  expect(teams.parse('{')).toEqual(err({ type: 'InvalidJson' }))
  const bug = catching((): InvalidJson => {
    throw new TypeError('bug')
  })((): Result<number, InvalidJson> => {
    throw new Error('any')
  }, {} as ClassMethodDecoratorContext)
  expect(bug).toThrow(TypeError)
})

describe.each([
  ['with decorators', Teams],
  ['without decorators', PlainTeams],
])('load %s', (_, Class) => {
  it('retries a lost connection, and logs nothing when that helps', async () => {
    const find = database(2)
    expect(await new Class({ find }).load('a')).toEqual(ok(ada))
    expect(find).toHaveBeenCalledTimes(3)
    expect(warn).not.toHaveBeenCalled()
  })

  it('gives up after the last retry and logs once, with the name of the method', async () => {
    const find = database(9)
    expect(await new Class({ find }).load('a')).toEqual(err({ type: 'Unavailable' }))
    expect(find).toHaveBeenCalledTimes(3)
    expect(warn.mock.calls).toEqual([['load failed', { type: 'Unavailable' }]])
  })

  it('does not retry a missing team', async () => {
    const find = database()
    expect(await new Class({ find }).load('x')).toEqual(err({ type: 'NotFound', id: 'x' }))
    expect(find).toHaveBeenCalledOnce()
  })

  it('rejects with a bug, without a retry', async () => {
    const find = database(1, new TypeError('bug'))
    await expect(new Class({ find }).load('a')).rejects.toThrow(TypeError)
    expect(find).toHaveBeenCalledOnce()
  })
})

it('without decorators, a signal ends the retries of one call', async () => {
  const find = database(9)
  expect(await new PlainTeams({ find }).load('a', AbortSignal.abort())).toEqual(err({ type: 'Unavailable' }))
  expect(find).toHaveBeenCalledOnce()
})

it('a method declared to return a ResultPromise still does', async () => {
  class Counter {
    @tapErr(() => {})
    @retrying({ retries: 0, baseDelayMs: 0, isRetryable: () => true })
    @catchingAsync((): NotFound => ({ type: 'NotFound', id: '' }))
    one(): ResultPromise<number, NotFound> {
      return ResultPromise.from(ok(1))
    }
  }
  const two = new Counter().one().map(n => n + 1)
  expect(await two.unwrap()).toBe(2)
})

it('@wrap returns the Err as void, and a wrapped field returns it with its type', () => {
  const lost: void = new LosesTheError().save('text')
  expect(lost).toEqual(err(new Error('disk full')))
  const returned: Result<void> = new ReturnsTheError().save('text')
  expect(returned).toEqual(err(new Error('disk full')))
})

it('an error that the method does not declare is a compile error', () => {
  class Wrong {
    // @ts-expect-error -- the method declares NotFound
    @catching((): InvalidJson => ({ type: 'InvalidJson' }))
    find(id: string): Result<string, NotFound> {
      return ok(id)
    }
  }
  expect(new Wrong().find('a')).toEqual(ok('a'))
})
