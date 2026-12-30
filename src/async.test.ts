// The helpers that return promises: fromAsync, wrapAsync, genAsync, rollbackOnErr and ResultPromise.
// Vitest fails the run on an unhandled rejection, so every rejection test also checks that none is left behind.

import type { Mock } from 'vitest'
import { describe, expect, it, vi } from 'vitest'

import { raise } from '../test/throwing.ts'
import type { AsyncResult, Err, Result } from './result.ts'
import { err, fromAsync, genAsync, ok, ResultPromise, rollbackOnErr, UnwrapError, wrapAsync } from './result.ts'

const boom = new Error('boom')
// oxlint-disable-next-line unicorn/no-thenable -- thenables are what is under test
const thenable = <T>(value: T): PromiseLike<T> => ({ then: resolve => Promise.resolve(value).then(resolve) })
/** Takes several microtasks, so that whoever does not wait for it gets ahead of it. */
async function slowly(done: () => void): Promise<void> {
  for (let tick = 0; tick < 20; tick++) await Promise.resolve()
  done()
}

describe('fromAsync', () => {
  it('calls the function once, synchronously, without arguments', async () => {
    const f = vi.fn(() => 1)
    const result = fromAsync(f)
    expect(f).toHaveBeenCalledExactlyOnceWith()
    await expect(result).resolves.toStrictEqual(ok(1))
  })

  it.each([
    { title: 'a value', f: () => 7 },
    { title: 'a promise', f: () => Promise.resolve(7) },
    { title: 'a thenable', f: () => thenable(7) },
  ])('resolves to Ok when the function returns $title', async ({ f }) => {
    await expect(fromAsync(f)).resolves.toStrictEqual(ok(7))
  })

  it.each([
    { title: 'a rejection', f: () => Promise.reject(boom) },
    { title: 'a synchronous throw', f: raise(boom) },
  ])('turns $title into an Err holding the thrown Error itself', async ({ f }) => {
    const result = await fromAsync(f)
    expect(result).toStrictEqual(err(boom))
    expect(result.unwrapErr()).toBe(boom)
  })

  it.each([
    { title: 'a string', thrown: 'down', message: 'down' },
    { title: 'undefined', thrown: undefined, message: 'undefined' },
    { title: 'an object without a prototype', thrown: Object.create(null), message: 'result-ts:nonError' },
    { title: 'an object whose toString throws', thrown: { toString: raise(boom) }, message: 'result-ts:nonError' },
  ])('wraps $title in an Error that has it as cause', async ({ thrown, message }) => {
    const error = (await fromAsync(() => Promise.reject(thrown))).unwrapErr()
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(message)
    expect(error.cause).toBe(thrown)
  })
})

describe('wrapAsync', () => {
  it('passes on the arguments and `this`', async () => {
    const db = {
      prefix: 'db',
      find(table: string, id: number) {
        return Promise.resolve(`${this.prefix}:${table}:${id}`)
      },
    }
    // oxlint-disable-next-line typescript/unbound-method -- the wrapper gets its `this` from the call below
    const find = wrapAsync(db.find)
    await expect(find.call(db, 'users', 1)).resolves.toStrictEqual(ok('db:users:1'))
  })

  it('calls the function synchronously, anew on every invocation and not before the first', async () => {
    let calls = 0
    const next = wrapAsync(() => ++calls)
    expect(calls).toBe(0)
    const first = next()
    expect(calls).toBe(1)
    await expect(first).resolves.toStrictEqual(ok(1))
    await expect(next()).resolves.toStrictEqual(ok(2))
  })

  it('turns a rejection or a synchronous throw into an Err', async () => {
    await expect(wrapAsync(() => Promise.reject(boom))()).resolves.toStrictEqual(err(boom))
    await expect(wrapAsync(raise(boom))()).resolves.toStrictEqual(err(boom))
  })
})

describe.each([
  { name: 'fromAsync', run: fromAsync },
  {
    name: 'wrapAsync',
    run: <T, E>(f: () => T | PromiseLike<T>, onReject: (thrown: unknown) => E) => wrapAsync(f, onReject)(),
  },
])('the error mapper of $name', ({ run }) => {
  it('receives the very value thrown, and its return value becomes the error', async () => {
    const thrown = { code: 1 }
    const onReject = vi.fn((_thrown: unknown) => 'mapped' as const)
    await expect(run(() => Promise.reject(thrown), onReject)).resolves.toStrictEqual(err('mapped'))
    expect(onReject).toHaveBeenCalledExactlyOnceWith(thrown)
    expect(onReject.mock.calls[0]?.[0]).toBe(thrown)
  })

  it('is not called on success', async () => {
    const onReject = vi.fn()
    await expect(run(() => 1, onReject)).resolves.toStrictEqual(ok(1))
    expect(onReject).not.toHaveBeenCalled()
  })

  it('rejects the promise when it throws itself', async () => {
    const defect = new Error('defect')
    await expect(run(raise(boom), raise(defect))).rejects.toBe(defect)
  })
})

describe('a mapper that is not a function, such as the index Array#map passes', () => {
  const thunks = [() => Promise.resolve(1), () => Promise.reject(boom)]

  it('is ignored by fromAsync', async () => {
    await expect(Promise.all(thunks.map(fromAsync))).resolves.toStrictEqual([ok(1), err(boom)])
  })

  it('is ignored by wrapAsync', async () => {
    const wrapped = thunks.map(wrapAsync)
    await expect(Promise.all(wrapped.map(f => f()))).resolves.toStrictEqual([ok(1), err(boom)])
  })
})

describe('genAsync', () => {
  it('runs the body with the value given first as its `this`', async () => {
    const self = { load: async () => ok('loaded') }
    const seen = await genAsync(self, async function* () {
      return ok([this, yield* await this.load()] as const)
    })
    expect(seen.unwrap()[0]).toBe(self)
    expect(seen.unwrap()[1]).toBe('loaded')
  })

  it.each([
    { title: 'Ok', returned: ok(1) },
    { title: 'Err', returned: err('no') },
  ])('resolves to the very $title the body returns', async ({ returned }) => {
    // oxlint-disable-next-line require-yield -- a body without steps
    const result = await genAsync(async function* () {
      return returned
    })
    expect(result).toBe(returned)
  })

  it('evaluates `yield*` of an awaited Ok to its value', async () => {
    const result = await genAsync(async function* () {
      const a = yield* await fromAsync(() => 2)
      const b = yield* await ResultPromise.from(ok(3))
      return ok(a * b)
    })
    expect(result).toStrictEqual(ok(6))
  })

  it('ends the body at the first Err and resolves to it', async () => {
    const first = err('first')
    const later = vi.fn(() => err('second'))
    const result = await genAsync(async function* () {
      yield* await Promise.resolve(first)
      yield* later()
      return ok(0)
    })
    expect(result).toBe(first)
    expect(later).not.toHaveBeenCalled()
  })

  it('finishes `finally` and `await using` disposal before it settles', async () => {
    const log: string[] = []
    await genAsync(async function* () {
      await using _resource = { [Symbol.asyncDispose]: () => slowly(() => log.push('disposed')) }
      try {
        yield* err('stop')
      } finally {
        await slowly(() => log.push('finally'))
      }
      return ok(0)
    }).then(() => log.push('settled'))
    expect(log).toStrictEqual(['finally', 'disposed', 'settled'])
  })

  it.each([
    {
      title: 'the body throws',
      // oxlint-disable-next-line require-yield -- throws before any step
      async *body(this: void) {
        return raise(boom)()
      },
    },
    {
      title: 'an awaited step rejects',
      async *body(this: void) {
        yield* await Promise.reject<Result<number, string>>(boom)
        return ok(0)
      },
    },
    {
      title: 'cleanup after an Err throws',
      async *body(this: void) {
        try {
          yield* err('stop')
        } finally {
          raise(boom)()
        }
        return ok(0)
      },
    },
  ])('rejects with the thrown value itself when $title', async ({ body }) => {
    await expect(genAsync(body)).rejects.toBe(boom)
  })

  describe('with a `yield*` on another Err inside `finally`', () => {
    const first = { step: 1 }
    const defect = new Error('result-ts:gen', { cause: first })

    it('rejects, with the first error as cause, after the cleanup around it has finished', async () => {
      const log: string[] = []
      const thrown = await genAsync(async function* () {
        await using _resource = { [Symbol.asyncDispose]: () => slowly(() => log.push('disposed')) }
        try {
          yield* err(first)
        } finally {
          yield* err('second')
          log.push('rest of the block')
        }
        return ok(0)
      }).catch((error: unknown) => error as Error)
      expect(thrown).toStrictEqual(defect)
      expect((thrown as Error).cause).toBe(first)
      expect(log).toStrictEqual(['disposed'])
    })

    it.each([
      {
        title: 'the body catches it',
        async *body(this: void) {
          try {
            yield* err(first)
            return ok(0)
          } finally {
            // oxlint-disable-next-line no-empty -- the case under test
            try {
              yield* err('second')
            } catch {}
          }
        },
      },
      {
        title: 'the body goes on forever',
        async *body(this: void) {
          while (true) {
            try {
              yield* err(first)
            } finally {
              // oxlint-disable-next-line no-unsafe-finally -- the case under test
              continue
            }
          }
        },
      },
    ])('rejects even if $title', async ({ body }) => {
      await expect(genAsync<Err<never, unknown>, Result<number, never>>(body)).rejects.toStrictEqual(defect)
    })
  })

  it('awaits the promise an Ok holds, as its type says', async () => {
    const run = genAsync(async function* () {
      const value: number = yield* ok(Promise.resolve(1))
      return ok(value)
    })
    await expect(run).resolves.toStrictEqual(ok(1))
  })

  it('keeps simultaneous runs of one body apart', async () => {
    const slow = Promise.withResolvers<Result<number, string>>()
    const steps = [slow.promise, Promise.resolve<Result<number, string>>(err('second'))]
    const body = async function* () {
      const value = yield* await steps.shift()!
      return ok(value)
    }
    const first = genAsync(body)
    await expect(genAsync(body)).resolves.toStrictEqual(err('second'))
    slow.resolve(ok(1))
    await expect(first).resolves.toStrictEqual(ok(1))
  })
})

describe('rollbackOnErr', () => {
  /** A driver as they all work: commits what the callback wrote, unless the callback throws. */
  const database = (failures: { commit?: Error; rollback?: Error } = {}) => {
    const log: string[] = []
    const transaction = async (callback: (tx: string[]) => Promise<void>): Promise<void> => {
      try {
        await callback(log)
      } catch (thrown) {
        log.push('rollback')
        throw failures.rollback ?? thrown
      }
      log.push('commit')
      if (failures.commit) throw failures.commit
    }
    return { log, transaction }
  }

  /** An Ok of a number or an Err of a text, both of one type. */
  const okOr = (payload: number | string): Result<number, string> =>
    typeof payload === 'number' ? ok(payload) : err(payload)

  it.each([
    { title: 'commits an Ok', result: ok(1), log: ['write', 'commit'] },
    { title: 'rolls an Err back', result: err('no'), log: ['write', 'rollback'] },
  ])('$title and resolves to the very Result of the body', async ({ result, log }) => {
    const db = database()
    const returned = await rollbackOnErr(db.transaction, async (tx: string[]) => {
      await slowly(() => tx.push('write'))
      return result
    })
    expect(returned).toBe(result)
    expect(db.log).toStrictEqual(log)
  })

  it('accepts a body that returns its Result without a promise', async () => {
    const db = database()
    expect(await rollbackOnErr(db.transaction, () => err('no'))).toStrictEqual(err('no'))
    expect(db.log).toStrictEqual(['rollback'])
  })

  it('shows the driver an UnwrapError with the error as cause', async () => {
    const seen = vi.fn()
    await rollbackOnErr(
      callback =>
        callback(undefined).catch((thrown: unknown) => {
          seen(thrown)
          throw thrown
        }),
      () => err('no'),
    )
    expect(seen).toHaveBeenCalledExactlyOnceWith(new UnwrapError('result-ts:unwrap', { cause: 'no' }))
  })

  it.each([
    { title: 'the body throws', db: database(), body: raise(boom) },
    { title: 'the commit fails', db: database({ commit: boom }), body: () => okOr(1) },
    { title: 'the rollback after an Err fails', db: database({ rollback: boom }), body: () => okOr('no') },
    { title: 'the driver never starts', db: { transaction: () => Promise.reject(boom) }, body: () => okOr(1) },
  ])('rejects with the same error when $title', async ({ db, body }) => {
    await expect(rollbackOnErr(db.transaction, body)).rejects.toBe(boom)
  })

  it('does not take a rejection without a reason for its own', async () => {
    const rejected = rollbackOnErr(
      // oxlint-disable-next-line prefer-promise-reject-errors -- what a careless driver does
      () => Promise.reject(),
      () => ok(1),
    )
    await expect(rejected).rejects.toBeUndefined()
  })

  it('returns the Result of the last attempt when the driver retries', async () => {
    const results = [err('conflict'), ok('second try')]
    const returned = await rollbackOnErr(
      callback => callback(undefined).catch(() => callback(undefined)),
      () => results.shift()!,
    )
    expect(returned).toStrictEqual(ok('second try'))
  })

  it('gives every attempt of a retry an error of its own', async () => {
    const causes: unknown[] = []
    const seen = (thrown: unknown) => causes.push((thrown as Error).cause)
    const errors = ['first', 'second']
    const retrying = async (callback: (tx: undefined) => Promise<void>) => {
      await callback(undefined).catch(seen)
      await callback(undefined).catch((thrown: unknown) => {
        seen(thrown)
        throw thrown
      })
    }
    expect(await rollbackOnErr(retrying, () => err(errors.shift()))).toStrictEqual(err('second'))
    expect(causes).toStrictEqual(['first', 'second'])
  })

  it('rejects when a later attempt throws, even an UnwrapError of its own', async () => {
    const defect = new UnwrapError('a bug in the body')
    const bodies = [() => okOr('no'), raise(defect)]
    const retrying = async (callback: (tx: undefined) => Promise<void>) => {
      await callback(undefined).catch(() => {})
      await callback(undefined)
    }
    await expect(rollbackOnErr(retrying, () => bodies.shift()!())).rejects.toBe(defect)
  })

  it('rejects when the driver fails with the error of an earlier attempt, not with the last Ok', async () => {
    const results = [okOr('conflict'), okOr(2)]
    const giveUp = (callback: (tx: undefined) => Promise<void>) =>
      callback(undefined).catch(async (first: unknown) => {
        await callback(undefined)
        throw first
      })
    await expect(rollbackOnErr(giveUp, () => results.shift()!)).rejects.toThrow(
      new UnwrapError('result-ts:unwrap', { cause: 'conflict' }),
    )
  })

  it('rejects when run resolves before the last attempt has finished', async () => {
    const bodies = [() => okOr('conflict'), () => new Promise<never>(() => {})]
    const careless = async (callback: (tx: undefined) => Promise<void>) => {
      await callback(undefined).catch(() => {})
      void callback(undefined)
      return 'early'
    }
    await expect(rollbackOnErr(careless, () => bodies.shift()!())).rejects.toThrow(
      new Error('result-ts:rollbackOnErr', { cause: 'early' }),
    )
  })

  it('ignores an earlier attempt that finishes after the last one', async () => {
    const slow = Promise.withResolvers<Result<number, string>>()
    const bodies = [() => slow.promise, () => okOr(2)]
    const impatient = async (callback: (tx: undefined) => Promise<void>) => {
      const abandoned = callback(undefined).catch(() => {})
      await callback(undefined)
      slow.resolve(okOr('too late'))
      await abandoned
    }
    expect(await rollbackOnErr(impatient, () => bodies.shift()!())).toStrictEqual(ok(2))
  })

  it('returns the Err even when the driver swallows the error', async () => {
    expect(
      await rollbackOnErr(
        callback => callback(undefined).catch(() => 'swallowed'),
        () => err('no'),
      ),
    ).toStrictEqual(err('no'))
  })
})

describe('ResultPromise', () => {
  it('is a Promise: it can be awaited, combined and returned as an AsyncResult', async () => {
    const result = ok(1)
    const promise = ResultPromise.from(result)
    const asAsyncResult = (): AsyncResult<number, never> => promise
    expect(promise).toBeInstanceOf(Promise)
    await expect(asAsyncResult()).resolves.toBe(result)
    const [combined] = await Promise.all([promise, Promise.resolve()])
    expect(combined).toBe(result)
  })

  it.each([
    { title: 'a Result', source: (result: Result<number, string>) => result },
    { title: 'a promise of a Result', source: (result: Result<number, string>) => Promise.resolve(result) },
    { title: 'a thenable of a Result', source: (result: Result<number, string>) => thenable(result) },
  ])('from() accepts $title', async ({ source }) => {
    const result = ok(1)
    const promise = ResultPromise.from(source(result))
    expect(promise).toBeInstanceOf(ResultPromise)
    await expect(promise).resolves.toBe(result)
  })

  it('has the documented methods and no others', () => {
    expect(Object.getOwnPropertyNames(ResultPromise.prototype).toSorted().join(' ')).toBe(
      'andThen catchTag constructor expect inspect inspectErr map mapErr match orElse unwrap unwrapOr unwrapOrElse',
    )
  })

  it('from() returns an existing ResultPromise as is', () => {
    const promise = ResultPromise.from(ok(1))
    expect(ResultPromise.from(promise)).toBe(promise)
  })

  it.each([
    { method: 'then', derive: (p: Promise<unknown>) => p.then(x => x) },
    { method: 'catch', derive: (p: Promise<unknown>) => p.catch(x => x) },
    { method: 'finally', derive: (p: Promise<unknown>) => p.finally(() => {}) },
  ])('$method() returns a plain Promise', ({ derive }) => {
    expect(Object.getPrototypeOf(derive(ResultPromise.from(ok(1))))).toBe(Promise.prototype)
  })
})

type Failure = { type: 'NotFound' } | { type: 'Forbidden' }
type Source = ResultPromise<unknown, Failure>
/** A mock fits every method, whatever its callback has to return. */
type Callback = Mock

const value = { id: 1 }
const failure: Failure = { type: 'NotFound' }
const success = ok<typeof value, Failure>(value)
const failed = err<Failure>(failure)
const source = (result: Result<unknown, Failure>): Source => ResultPromise.from(result)

const steps = [
  {
    method: 'map',
    apply: (p: Source, f: Callback) => p.map(f),
    input: success,
    payload: value,
    returns: 'mapped',
    gives: ok('mapped'),
  },
  {
    method: 'mapErr',
    apply: (p: Source, f: Callback) => p.mapErr(f),
    input: failed,
    payload: failure,
    returns: 'mapped',
    gives: err('mapped'),
  },
  {
    method: 'andThen',
    apply: (p: Source, f: Callback) => p.andThen(f),
    input: success,
    payload: value,
    returns: err('next failed'),
    gives: err('next failed'),
  },
  {
    method: 'orElse',
    apply: (p: Source, f: Callback) => p.orElse(f),
    input: failed,
    payload: failure,
    returns: ok('recovered'),
    gives: ok('recovered'),
  },
  {
    method: 'catchTag',
    apply: (p: Source, f: Callback) => p.catchTag('NotFound', f),
    input: failed,
    payload: failure,
    returns: ok('recovered'),
    gives: ok('recovered'),
  },
  {
    method: 'inspect',
    apply: (p: Source, f: Callback) => p.inspect(f),
    input: success,
    payload: value,
    returns: 'ignored',
    gives: success,
  },
  {
    method: 'inspectErr',
    apply: (p: Source, f: Callback) => p.inspectErr(f),
    input: failed,
    payload: failure,
    returns: 'ignored',
    gives: failed,
  },
]

describe.each(steps)('ResultPromise $method', ({ apply, input, payload, returns, gives }) => {
  it.each([
    { kind: 'a sync', callback: () => returns },
    { kind: 'an async', callback: async () => returns },
  ])('calls $kind callback once with the payload and waits for its outcome', async ({ callback }) => {
    const f: Callback = vi.fn(callback)
    const next = apply(source(input), f)
    expect(next).toBeInstanceOf(ResultPromise)
    await expect(next).resolves.toStrictEqual(gives)
    expect(f).toHaveBeenCalledExactlyOnceWith(payload)
    expect(f.mock.calls[0]?.[0]).toBe(payload)
  })

  it.each([
    { kind: 'throws', callback: raise(boom) },
    { kind: 'rejects', callback: () => Promise.reject(boom) },
  ])('rejects with the very same value when the callback $kind', async ({ callback }) => {
    await expect(apply(source(input), vi.fn(callback))).rejects.toBe(boom)
  })
})

describe('ResultPromise steps that do not apply', () => {
  const otherSide = steps.map(step => {
    const input = step.input === success ? failed : success
    return { ...step, title: input.ok ? 'an Ok' : 'an Err', input }
  })
  const skipped = [
    ...otherSide,
    ...steps
      .filter(step => step.method === 'catchTag')
      .map(step => ({ ...step, title: 'an Err with another tag', input: err<Failure>({ type: 'Forbidden' }) })),
  ]

  it.each(skipped)('$method passes on $title as the same instance, without a call', async ({ apply, input }) => {
    const f = vi.fn()
    await expect(apply(source(input), f)).resolves.toBe(input)
    expect(f).not.toHaveBeenCalled()
  })

  it.each(steps.filter(step => step.method.startsWith('inspect')))(
    '$method keeps the same instance after its callback',
    async ({ apply, input }) => {
      await expect(apply(source(input), vi.fn())).resolves.toBe(input)
    },
  )
})

describe('ResultPromise chains', () => {
  it('start a step only after the async one before it has finished', async () => {
    const log: string[] = []
    await ResultPromise.from(ok(1))
      .inspect(() => slowly(() => log.push('first finished')))
      .map(() => log.push('second started'))
    expect(log).toStrictEqual(['first finished', 'second started'])
  })

  const ends = [
    ...steps,
    { method: 'unwrap', apply: (p: Source) => p.unwrap() },
    { method: 'expect', apply: (p: Source) => p.expect('the source cannot fail') },
    { method: 'unwrapOr', apply: (p: Source) => p.unwrapOr(0) },
    { method: 'unwrapOrElse', apply: (p: Source, f: Callback) => p.unwrapOrElse(f) },
    { method: 'match', apply: (p: Source, f: Callback) => p.match({ ok: f, err: f }) },
  ]

  it.each(ends)('$method rejects like its rejected source and calls nothing', async ({ apply }) => {
    const f = vi.fn()
    const rejected: Source = ResultPromise.from(Promise.reject<Result<unknown, Failure>>(boom))
    await expect(apply(rejected, f)).rejects.toBe(boom)
    expect(f).not.toHaveBeenCalled()
  })
})

describe('ResultPromise unwrap, expect, unwrapOr and unwrapOrElse', () => {
  it('settles in the order of the calls, whichever method unwraps', async () => {
    const order: string[] = []
    const log = (name: string) => () => order.push(name)
    await Promise.all([
      source(success).expect('seeded').then(log('expect')),
      source(success).unwrap().then(log('unwrap')),
      source(success).unwrapOr(0).then(log('unwrapOr')),
    ])
    expect(order).toStrictEqual(['expect', 'unwrap', 'unwrapOr'])
  })

  const unwraps = [
    { method: 'unwrap', apply: (p: Source) => p.unwrap(), message: 'result-ts:unwrap' },
    { method: 'expect', apply: (p: Source) => p.expect('seeded at startup'), message: 'seeded at startup' },
  ]

  it.each(unwraps)('$method resolves to the value', async ({ apply }) => {
    await expect(apply(source(success))).resolves.toBe(value)
  })

  it.each(unwraps)('$method rejects with an UnwrapError that has the error as cause', async ({ apply, message }) => {
    const thrown = (await apply(source(failed)).catch((error: unknown) => error)) as Error
    expect(thrown).toStrictEqual(new UnwrapError(message, { cause: failure }))
    expect(thrown.cause).toBe(failure)
  })

  it('unwrapOr and unwrapOrElse resolve to the value of an Ok and ignore the fallback', async () => {
    const f = vi.fn()
    await expect(source(success).unwrapOr(0)).resolves.toBe(value)
    await expect(source(success).unwrapOrElse(f)).resolves.toBe(value)
    expect(f).not.toHaveBeenCalled()
  })

  it.each([
    { kind: 'a plain', fallback: 'fallback' },
    { kind: 'an async', fallback: Promise.resolve('fallback') },
  ])('on an Err they resolve to $kind fallback', async ({ fallback }) => {
    const f: Callback = vi.fn(() => fallback)
    await expect(source(failed).unwrapOr(fallback)).resolves.toBe('fallback')
    await expect(source(failed).unwrapOrElse(f)).resolves.toBe('fallback')
    expect(f).toHaveBeenCalledExactlyOnceWith(failure)
    expect(f.mock.calls[0]?.[0]).toBe(failure)
  })

  it.each([
    { kind: 'throws', f: raise(boom) },
    { kind: 'rejects', f: () => Promise.reject(boom) },
  ])('unwrapOrElse rejects with the very same value when the fallback function $kind', async ({ f }) => {
    await expect(source(failed).unwrapOrElse(f)).rejects.toBe(boom)
  })
})

describe('ResultPromise match', () => {
  it.each([
    { side: 'ok' as const, other: 'err' as const, input: success, payload: value },
    { side: 'err' as const, other: 'ok' as const, input: failed, payload: failure },
  ])('calls only the $side handler and resolves to what it returns', async ({ side, other, input, payload }) => {
    const handlers = { ok: vi.fn(), err: vi.fn() }
    handlers[side].mockReturnValue('plain')
    await expect(source(input).match(handlers)).resolves.toBe('plain')
    expect(handlers[side]).toHaveBeenCalledExactlyOnceWith(payload)
    expect(handlers[other]).not.toHaveBeenCalled()
  })

  it('waits for an async handler', async () => {
    const later = async () => 'later'
    await expect(source(success).match({ ok: later, err: later })).resolves.toBe('later')
  })

  it.each([
    { side: 'ok', input: success },
    { side: 'err', input: failed },
  ])('rejects with what the $side handler throws', async ({ input }) => {
    await expect(source(input).match({ ok: raise(boom), err: raise(boom) })).rejects.toBe(boom)
  })
})
