import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type * as ResultModule from './result.ts'
import type { AsyncResult, Messages } from './result.ts'
import {
  all,
  assertErr,
  assertOk,
  Err,
  err,
  fromAsync,
  fromJSON,
  gen,
  genAsync,
  isResult,
  isResultJSON,
  isTagged,
  Ok,
  ok,
  Result,
  ResultPromise,
  setMessages,
  taggedBy,
  tryCatch,
  UnwrapError,
  wrap,
  wrapAsync,
} from './result.ts'

const parseNum = (raw: string): Result<number, string> => {
  const n = Number(raw)
  return Number.isNaN(n) ? err(`NaN: ${raw}`) : ok(n)
}

describe('constructors', () => {
  it('ok / err build class instances', () => {
    expect(ok(1) instanceof Ok).toBeTruthy()
    expect(err('e') instanceof Err).toBeTruthy()
    expect(ok().unwrap()).toBe(undefined)
  })

  it('Result.is recognizes both variants only', () => {
    expect(Result.is(ok(1))).toBe(true)
    expect(Result.is(err(1))).toBe(true)
    expect(Result.is({ ok: true, value: 1 })).toBe(false)
    expect(Result.is(null)).toBe(false)
  })
})

describe('Ok', () => {
  const r = parseNum('21')

  it('narrows via discriminant and methods', () => {
    expect(r.ok).toBe(true)
    expect(r.isOk()).toBe(true)
    expect(r.isErr()).toBe(false)
    assertOk(r)
    expect(r.value).toBe(21)
  })

  it('map / andThen apply, mapErr / orElse skip', () => {
    const onErr = vi.fn((e: string) => err(e))
    expect(r.map(n => n * 2).unwrap()).toBe(42)
    expect(r.andThen(n => parseNum(String(n + 1))).unwrap()).toBe(22)
    expect(r.mapErr(e => e.length).unwrap()).toBe(21)
    expect(r.orElse(onErr).unwrap()).toBe(21)
    expect(onErr.mock.calls.length).toBe(0)
  })

  it('andThen propagates the inner Err', () => {
    expect(r.andThen(() => err('inner')).unwrapErr()).toBe('inner')
  })

  it('inspect runs, inspectErr does not; both return the same instance', () => {
    const seen = vi.fn()
    expect(r.inspect(seen)).toBe(r)
    expect(r.inspectErr(seen)).toBe(r)
    expect(seen.mock.calls).toStrictEqual([[21]])
  })

  it('match / unwrap family', () => {
    expect(r.match({ ok: v => `ok:${v}`, err: e => `err:${e}` })).toBe('ok:21')
    expect(r.unwrap()).toBe(21)
    expect(r.expect('must parse')).toBe(21)
    expect(r.unwrapOr(0)).toBe(21)
    expect(r.unwrapOrElse(() => 0)).toBe(21)
  })

  it('passthroughs return the same immutable instance (no copy)', () => {
    const f = vi.fn()
    expect(r.mapErr(f)).toBe(r)
    expect(r.orElse(f)).toBe(r)
    expect(r.catchTag('NotFound' as never, f)).toBe(r)
    expect(f).not.toHaveBeenCalled()
  })

  it('unwrapErr throws UnwrapError with the value as cause', () => {
    expect(() => r.unwrapErr()).toThrow(UnwrapError)
    expect(() => r.unwrapErr()).toThrow(expect.objectContaining({ name: 'UnwrapError', cause: 21 }))
  })

  it('toJSON', () => {
    expect(r.toJSON()).toStrictEqual({ ok: true, value: 21 })
    expect(JSON.stringify(r)).toBe('{"ok":true,"value":21}')
  })
})

describe('Err', () => {
  const r = parseNum('x')

  it('narrows via discriminant and methods', () => {
    expect(r.ok).toBe(false)
    expect(r.isOk()).toBe(false)
    expect(r.isErr()).toBe(true)
    assertErr(r)
    expect(r.error).toBe('NaN: x')
  })

  it('passthroughs return the same immutable instance (no copy)', () => {
    const f = vi.fn()
    expect(r.map(f)).toBe(r)
    expect(r.andThen(f)).toBe(r)
    expect(f).not.toHaveBeenCalled()
  })

  it('map / andThen skip, mapErr / orElse apply', () => {
    const onOk = vi.fn((n: number) => ok(n))
    expect(r.map(n => n * 2).unwrapErr()).toBe('NaN: x')
    expect(r.andThen(onOk).unwrapErr()).toBe('NaN: x')
    expect(onOk.mock.calls.length).toBe(0)
    expect(r.mapErr(e => e.length).unwrapErr()).toBe(6)
    expect(r.orElse(() => ok(0)).unwrap()).toBe(0)
    expect(r.orElse(e => err(e.toUpperCase())).unwrapErr()).toBe('NAN: X')
  })

  it('inspectErr runs, inspect does not', () => {
    const seen = vi.fn()
    expect(r.inspect(seen)).toBe(r)
    expect(r.inspectErr(seen)).toBe(r)
    expect(seen.mock.calls).toStrictEqual([['NaN: x']])
  })

  it('match / fallbacks', () => {
    expect(r.match({ ok: v => `ok:${v}`, err: e => `err:${e}` })).toBe('err:NaN: x')
    expect(r.unwrapOr(-1)).toBe(-1)
    expect(r.unwrapOrElse(e => e.length)).toBe(6)
    expect(r.unwrapErr()).toBe('NaN: x')
  })

  it('UnwrapError keeps `name` on the prototype, like the built-in errors', () => {
    const e = new UnwrapError('x')
    expect(e.name).toBe('UnwrapError')
    expect(Object.keys(e)).toStrictEqual([])
    expect(String(e)).toBe('UnwrapError: x')
  })

  it('unwrap / expect throw UnwrapError with the error as cause', () => {
    expect(() => r.unwrap()).toThrow(
      expect.objectContaining({ name: 'UnwrapError', message: 'result-ts:unwrap', cause: 'NaN: x' }),
    )
    expect(() => r.expect('config port')).toThrow(
      expect.objectContaining({ name: 'UnwrapError', message: 'config port', cause: 'NaN: x' }),
    )
  })

  it('toJSON', () => {
    expect(r.toJSON()).toStrictEqual({ ok: false, error: 'NaN: x' })
  })

  it('iterates over itself once, so code that loops over any iterable does not throw', () => {
    expect([...r]).toStrictEqual([r])
  })
})

describe('in test frameworks', () => {
  /** The message of a failing assertion. */
  const failure = (assertion: () => void): string => tryCatch(assertion).unwrapErr().message

  it('toEqual / toStrictEqual compare the payload', () => {
    expect(ok({ id: 1 })).toStrictEqual(ok({ id: 1 }))
    expect(err({ type: 'A' })).toStrictEqual(err({ type: 'A' }))
    expect({ nested: [err('a')] }).toEqual({ nested: [err('a')] })
    expect(ok(1)).not.toEqual(ok(2))
    expect(err('a')).not.toEqual(err('b'))
    expect({ nested: [err('a')] }).not.toEqual({ nested: [err('b')] })
    expect(ok(1)).not.toEqual(err(1))
  })

  it('a failing assertion shows the result: `inspect` is not mistaken for a formatter hook', () => {
    expect(failure(() => expect(ok(41)).toBe(42))).toMatch(/ok: true, value: 41/)
    expect(failure(() => expect(err('boom')).toBe(42))).toMatch(/ok: false, error: 'boom'/)
  })
})

describe('Result.fromJSON', () => {
  it('round-trips through JSON and structuredClone', () => {
    const viaJson = Result.fromJSON<number, string>(JSON.parse(JSON.stringify(ok(5))))
    const viaClone = Result.fromJSON(structuredClone(err('boom').toJSON()))
    expect(viaJson instanceof Ok).toBeTruthy()
    expect(viaJson.unwrap()).toBe(5)
    expect(viaClone instanceof Err).toBeTruthy()
    expect(viaClone.unwrapErr()).toBe('boom')
  })

  it('round-trips an undefined payload, which JSON.stringify drops', () => {
    const viaJson = (r: Result<unknown, unknown>) => Result.fromJSON(JSON.parse(JSON.stringify(r)))
    expect(viaJson(ok()).toJSON()).toStrictEqual({ ok: true, value: undefined })
    expect(viaJson(err(undefined)).toJSON()).toStrictEqual({ ok: false, error: undefined })
  })
})

describe('Result.try', () => {
  it('Ok on success', () => {
    expect(Result.try(() => JSON.parse('[1]')).unwrap()).toStrictEqual([1])
  })

  it('default mapper keeps Error instances', () => {
    const r = Result.try(() => JSON.parse('{bad'))
    expect(r.unwrapErr() instanceof SyntaxError).toBeTruthy()
  })

  it('default mapper wraps non-Error throws, keeping the original as cause', () => {
    const e = Result.try(() => {
      // oxlint-disable-next-line no-throw-literal -- non-Error throws are the case under test
      throw 'plain string'
    }).unwrapErr()
    expect(e instanceof Error).toBeTruthy()
    expect(e.message).toBe('plain string')
    expect(e.cause).toBe('plain string')
  })

  it('default mapper never throws, even for values that cannot be stringified', async () => {
    const hostile = [
      Object.create(null),
      {
        toString() {
          throw new Error('toString exploded')
        },
      },
    ]
    for (const thrown of hostile) {
      const sync = Result.try(() => {
        throw thrown
      }).unwrapErr()
      expect(sync.message).toBe('result-ts:nonError')
      expect(sync.cause).toBe(thrown)
      const async = (await Result.fromAsync(() => Promise.reject(thrown))).unwrapErr()
      expect(async.cause).toBe(thrown)
    }
  })

  it('custom mapper', () => {
    const r = Result.try(
      () => JSON.parse('{bad'),
      () => 'invalid-json',
    )
    expect(r.unwrapErr()).toBe('invalid-json')
  })
})

describe('Result.fromAsync', () => {
  it('resolves to Ok', async () => {
    expect((await Result.fromAsync(async () => 7)).unwrap()).toBe(7)
    expect((await Result.fromAsync(() => 8)).unwrap()).toBe(8)
  })

  it('rejection → Err (never rejects itself)', async () => {
    const r = await Result.fromAsync(() => Promise.reject(new Error('down')))
    expect(r.unwrapErr().message).toBe('down')
  })

  it('synchronous throw before any await → Err (same as Promise.try)', async () => {
    const r = await Result.fromAsync((): Promise<number> => {
      throw new TypeError('sync')
    })
    expect(r.unwrapErr() instanceof TypeError).toBeTruthy()
  })

  it('custom mapper', async () => {
    const r = await Result.fromAsync(
      () => Promise.reject(new Error('x')),
      () => ({ type: 'network' }),
    )
    expect(r.unwrapErr()).toStrictEqual({ type: 'network' })
  })
})

describe('passed to Array#map directly: the index is not an error mapper', () => {
  const boom = new Error('boom')
  const thunks = [
    () => 1,
    (): number => {
      throw boom
    },
  ]

  it('try / wrap', () => {
    expect(thunks.map(Result.try)).toEqual([ok(1), err(boom)])
    expect(thunks.map(Result.wrap).map(f => f())).toEqual([ok(1), err(boom)])
  })

  it('fromAsync / wrapAsync', async () => {
    expect(await Promise.all(thunks.map(Result.fromAsync))).toEqual([ok(1), err(boom)])
    expect(await Promise.all(thunks.map(Result.wrapAsync).map(async f => f()))).toEqual([ok(1), err(boom)])
  })
})

describe('a throwing error mapper is a defect', () => {
  const defect = new Error('unknown driver error')
  const rethrow = (): never => {
    throw defect
  }
  const fail = (): never => {
    throw new Error('original')
  }

  it('try / wrap let it through', () => {
    expect(() => Result.try(fail, rethrow)).toThrow(defect)
    expect(() => Result.wrap(fail, rethrow)()).toThrow(defect)
  })

  it('fromAsync / wrapAsync reject with it', async () => {
    await expect(Result.fromAsync(fail, rethrow)).rejects.toBe(defect)
    await expect(Result.wrapAsync(fail, rethrow)()).rejects.toBe(defect)
  })
})

describe('an undefined error is still a failure', () => {
  const failed = err(undefined)

  it('err / mapErr / all / gen', () => {
    expect(failed.ok).toBe(false)
    expect(err('x').mapErr(() => undefined).ok).toBe(false)
    expect(Result.all([ok(1), failed]).ok).toBe(false)
    expect(
      Result.gen(function* () {
        yield* failed
        return ok(1)
      }).ok,
    ).toBe(false)
  })

  it('a thrown or rejected undefined, with and without a mapper', async () => {
    const fail = (): never => {
      // oxlint-disable-next-line no-throw-literal -- a thrown undefined is the case under test
      throw undefined
    }
    expect(Result.try(fail).ok).toBe(false)
    expect(Result.try(fail, e => e).ok).toBe(false)
    expect((await Result.fromAsync(fail)).ok).toBe(false)
    expect((await Result.fromAsync(fail, e => e)).ok).toBe(false)
  })
})

describe('Result.all', () => {
  it('collects Ok values in order (tuple)', () => {
    const r = Result.all([ok(1), ok('a'), ok(true)])
    expect(r.unwrap()).toStrictEqual([1, 'a', true])
  })

  it('returns the first Err', () => {
    expect(Result.all([ok(1), err('first'), err('second')]).unwrapErr()).toBe('first')
  })

  it('accepts any iterable, e.g. iterator helpers', () => {
    const r = Result.all(['1', '2', '3'].values().map(parseNum))
    expect(r.unwrap()).toStrictEqual([1, 2, 3])
  })

  it('empty input → Ok([])', () => {
    expect(Result.all([]).unwrap()).toStrictEqual([])
  })
})

describe('Result.gen', () => {
  it("returns the body's Result when every step is Ok", () => {
    const r = Result.gen(function* () {
      const a = yield* parseNum('1')
      const b = yield* parseNum('2')
      return ok(a + b)
    })
    expect(r.unwrap()).toBe(3)
  })

  it('body may return an Err directly', () => {
    const r = Result.gen(function* () {
      const a = yield* parseNum('-1')
      return a < 0 ? err('negative') : ok(a)
    })
    expect(r.unwrapErr()).toBe('negative')
  })

  it('short-circuits on the first Err and skips the rest', () => {
    const after = vi.fn()
    const r = Result.gen(function* () {
      const a = yield* parseNum('1')
      const b = yield* parseNum('nope')
      after()
      return ok(a + b)
    })
    expect(r.unwrapErr()).toBe('NaN: nope')
    expect(after.mock.calls.length).toBe(0)
  })

  it('disposes `using` resources and runs finally on early exit, in reverse order', () => {
    const log: string[] = []
    const resource = (name: string): Disposable => ({ [Symbol.dispose]: () => log.push(`dispose ${name}`) })

    const r = Result.gen(function* () {
      try {
        using _a = resource('a')
        using _b = resource('b')
        yield* parseNum('bad')
        return ok('unreachable')
      } finally {
        log.push('finally')
      }
    })

    expect(r.isErr()).toBe(true)
    expect(log).toStrictEqual(['dispose b', 'dispose a', 'finally'])
  })

  it('does not catch exceptions (defects propagate)', () => {
    expect(() =>
      Result.gen(function* () {
        yield* parseNum('1')
        throw new RangeError('bug')
      }),
    ).toThrow(RangeError)
  })
})

describe('Result.genAsync', () => {
  const fetchNum = (raw: string) => Promise.resolve(parseNum(raw))

  it('awaits async steps', async () => {
    const r = await Result.genAsync(async function* () {
      const a = yield* await fetchNum('20')
      const b = yield* parseNum('22') // sync Results work too
      return ok(a + b)
    })
    expect(r.unwrap()).toBe(42)
  })

  it('short-circuits and awaits Symbol.asyncDispose before settling', async () => {
    const log: string[] = []
    const r = await Result.genAsync(async function* () {
      await using _conn = {
        async [Symbol.asyncDispose]() {
          await new Promise(resolve => setTimeout(resolve, 5))
          log.push('closed')
        },
      }
      yield* await fetchNum('bad')
      return ok(0)
    })
    log.push('settled')
    expect(r.unwrapErr()).toBe('NaN: bad')
    expect(log).toStrictEqual(['closed', 'settled'])
  })

  it('rejects when the body throws', async () => {
    await expect(
      Result.genAsync(async function* () {
        yield* await fetchNum('1')
        throw new RangeError('bug')
      }),
    ).rejects.toThrow(RangeError)
  })
})

type DomainError =
  | { type: 'NotFound'; id: string }
  | { type: 'Conflict'; version: number }
  | { type: 'Timeout'; ms: number }

const failWith = (e: DomainError): Result<string, DomainError> => err(e)

describe('catchTag', () => {
  it('recovers only the matching tag', () => {
    const r = failWith({ type: 'NotFound', id: '42' }).catchTag('NotFound', e => ok(`default for ${e.id}`))
    expect(r.unwrap()).toBe('default for 42')
  })

  it('passes other tags through unchanged', () => {
    const r = failWith({ type: 'Timeout', ms: 500 }).catchTag('NotFound', () => ok('never'))
    expect(r.unwrapErr()).toStrictEqual({ type: 'Timeout', ms: 500 })
  })

  it('handler may fail with a new error', () => {
    const r = failWith({ type: 'Conflict', version: 3 }).catchTag('Conflict', e =>
      err({ type: 'Stale', at: e.version }),
    )
    expect(r.unwrapErr()).toStrictEqual({ type: 'Stale', at: 3 })
  })

  it('is a no-op on Ok', () => {
    const handler = vi.fn(() => ok('x'))
    const r: Result<string, DomainError> = ok('value')
    expect(r.catchTag('NotFound', handler).unwrap()).toBe('value')
    expect(handler.mock.calls.length).toBe(0)
  })

  it('ignores untagged runtime values (null, primitives)', () => {
    const r = err<{ type: 'A' } | null>(null).catchTag('A', () => ok(1))
    expect(r.unwrapErr()).toBe(null)
  })
})

describe('matchTag', () => {
  const describe_ = (e: DomainError) =>
    Result.matchTag(e, {
      NotFound: e => `missing ${e.id}`,
      Conflict: e => `conflict at v${e.version}`,
      Timeout: e => e.ms,
    })

  it('dispatches to the handler for the tag with the narrowed value', () => {
    expect(describe_({ type: 'NotFound', id: 'a' })).toBe('missing a')
    expect(describe_({ type: 'Conflict', version: 2 })).toBe('conflict at v2')
    expect(describe_({ type: 'Timeout', ms: 9 })).toBe(9)
  })

  it('a tag the types did not foresee is a TypeError, never an Object.prototype member', () => {
    const lie = (type: string) => ({ type }) as unknown as DomainError
    for (const type of ['Unknown', 'constructor', 'toString', '__proto__']) {
      const defect = new TypeError('result-ts:matchTag', { cause: { type } })
      expect(() => describe_(lie(type))).toThrow(defect)
    }
    // An untrusted tag is quoted and escaped, so it cannot forge a line in a log.
    for (const matchTag of [(tag: string) => `no handler for ${tag}`, 'no handler for {tag}']) {
      Result.setMessages({ matchTag })
      expect(() => describe_(lie('x\nFAKE LOG LINE'))).toThrow('no handler for "x\\nFAKE LOG LINE"')
    }
    Result.setMessages({})
  })
})

describe('Result.wrap / wrapAsync', () => {
  it('wrap keeps the parameter list and catches throws', () => {
    const parseJson = Result.wrap((text: string): unknown => JSON.parse(text))
    expect(parseJson('[1]').unwrap()).toStrictEqual([1])
    expect(parseJson('{').unwrapErr() instanceof SyntaxError).toBeTruthy()
  })

  it('wrap with a custom mapper', () => {
    const div = Result.wrap(
      (a: number, b: number) => {
        if (b === 0) throw new RangeError('div by zero')
        return a / b
      },
      () => ({ type: 'DivByZero' }),
    )
    expect(div(6, 3).unwrap()).toBe(2)
    expect(div(1, 0).unwrapErr()).toStrictEqual({ type: 'DivByZero' })
  })

  it('wrap / wrapAsync forward `this`, so wrapped methods keep working', async () => {
    const client = {
      prefix: 'db:',
      query(this: { prefix: string }, q: string) {
        return `${this.prefix}${q}`
      },
      safeQuery: undefined as unknown as (q: string) => Result<string>,
      safeQueryAsync: undefined as unknown as (q: string) => AsyncResult<string>,
    }
    // Passing the method unbound is the point: the wrapper is installed as a method and forwards `this`.
    // oxlint-disable-next-line typescript/unbound-method -- see above
    client.safeQuery = Result.wrap(client.query)
    // oxlint-disable-next-line typescript/unbound-method -- see above
    client.safeQueryAsync = Result.wrapAsync(client.query)
    expect(client.safeQuery('x').unwrap()).toBe('db:x')
    expect((await client.safeQueryAsync('y')).unwrap()).toBe('db:y')
  })

  it('wrapAsync never rejects', async () => {
    const fetchUser = Result.wrapAsync(async (id: number) => {
      if (id < 0) throw new Error('bad id')
      return { id }
    })
    expect((await fetchUser(1)).unwrap()).toStrictEqual({ id: 1 })
    expect((await fetchUser(-1)).unwrapErr().message).toBe('bad id')
    const mapped = Result.wrapAsync(
      () => Promise.reject(new Error('x')),
      () => 'mapped',
    )
    expect((await mapped()).unwrapErr()).toBe('mapped')
  })
})

describe('Result.all (record)', () => {
  it('collects values by key', () => {
    const r = Result.all({ a: ok(1), b: ok('two') })
    expect(r.unwrap()).toStrictEqual({ a: 1, b: 'two' })
  })

  it('returns the first Err in key order', () => {
    const r = Result.all({ a: ok(1), b: err('bad b'), c: err('bad c') })
    expect(r.unwrapErr()).toBe('bad b')
  })

  it('empty record → Ok({})', () => {
    expect(Result.all({}).unwrap()).toStrictEqual({})
  })

  it('a "__proto__" key stays an own key and never replaces the prototype', () => {
    const input: Record<string, unknown> = JSON.parse('{"__proto__": {"isAdmin": true}, "name": "ada"}')
    const r = Result.all(Object.fromEntries(Object.entries(input).map(([k, v]) => [k, ok(v)])))
    const value = r.unwrap() as Record<string, unknown>
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
    expect(Object.keys(value)).toStrictEqual(['__proto__', 'name'])
    expect('isAdmin' in value).toBe(false)
  })
})

describe('gen guard: yield* inside finally', () => {
  // The error that ended the body is the cause.
  const defect = new Error('result-ts:gen', { cause: 'first' })

  it('gen throws instead of leaving cleanup suspended', () => {
    expect(() =>
      Result.gen(function* () {
        try {
          yield* err('first')
          return ok(1)
        } finally {
          yield* err('during cleanup')
        }
      }),
    ).toThrow(defect)
  })

  it('genAsync rejects likewise', async () => {
    await expect(
      Result.genAsync(async function* () {
        try {
          yield* err('first')
          return ok(1)
        } finally {
          yield* err('during cleanup')
        }
      }),
    ).rejects.toThrow(defect)
  })
})

describe('brand: instanceof across module copies', () => {
  it('instances from a second copy of the module are recognized', async () => {
    // A byte-identical copy at another path = a separate module instance with its own
    // Ok/Err classes, the same situation as two installed copies of the package.
    const dir = await mkdtemp(join(tmpdir(), 'result-copy-'))
    const path = join(dir, 'result.ts')
    for (const name of ['result', 'core', 'sync', 'async'])
      await copyFile(new URL(`./${name}.ts`, import.meta.url), join(dir, `${name}.ts`))

    const copy = (await import(pathToFileURL(path).href)) as typeof ResultModule
    await rm(dir, { recursive: true })
    expect(copy.Ok).not.toBe(Ok)
    expect(copy.ok(1) instanceof Ok).toBeTruthy()
    expect(copy.err('e') instanceof Err).toBeTruthy()
    expect(ok(1) instanceof copy.Ok).toBeTruthy()
    expect(Result.is(copy.ok(1))).toBe(true)
    expect(copy.ok(1) instanceof Err).toBe(false)

    // The copies share the texts too: an application sets them once.
    copy.setMessages({ unwrap: 'shared' })
    expect(() => err('e').unwrap()).toThrow('shared')
    setMessages({})
    expect(() => copy.err('e').unwrap()).toThrow('result-ts:unwrap')
  })

  it('look-alike objects are rejected', () => {
    expect({ ok: true, value: 1 } instanceof Ok).toBe(false)
    expect({ ok: false, error: 1 } instanceof Err).toBe(false)
    expect((null as unknown) instanceof Ok).toBe(false)
  })

  it('brand is invisible to JSON, spread and keys', () => {
    expect(Object.keys(ok(1))).toStrictEqual(['ok', 'value'])
    expect(Object.getOwnPropertySymbols(ok(1))).toStrictEqual([])
    // oxlint-disable-next-line typescript/no-misused-spread -- verifying what spread copies
    expect({ ...err('e') }).toStrictEqual({ ok: false, error: 'e' })
  })
})

describe('assertOk / assertErr', () => {
  it('assertOk passes on Ok, throws UnwrapError with the error as cause on Err', () => {
    assertOk(ok(1))
    expect(() => assertOk(err('boom'))).toThrow(
      expect.objectContaining({ name: 'UnwrapError', message: 'result-ts:assertOk', cause: 'boom' }),
    )
    expect(() => assertOk(err('boom'), 'config must load')).toThrow(
      expect.objectContaining({ message: 'config must load' }),
    )
  })

  it('assertErr passes on Err, throws on Ok', () => {
    assertErr(err('e'))
    expect(() => assertErr(ok(5))).toThrow(
      expect.objectContaining({ name: 'UnwrapError', message: 'result-ts:assertErr', cause: 5 }),
    )
  })
})

describe('isTagged', () => {
  it('matches the tag only', () => {
    const e = { type: 'Conflict', version: 1 } as DomainError
    expect(isTagged(e, 'Conflict')).toBe(true)
    expect(isTagged(e, 'NotFound')).toBe(false)
    expect(Result.isTagged(null as { type: 'A' } | null, 'A')).toBe(false)
  })
})

describe('isResultJSON / fromJSON validation', () => {
  it('accepts both shapes', () => {
    expect(isResultJSON({ ok: true, value: undefined })).toBe(true)
    expect(Result.isJSON({ ok: false, error: null })).toBe(true)
  })

  it('accepts a lone `ok`: the JSON form of an undefined payload', () => {
    expect(isResultJSON({ ok: true })).toBe(true)
    expect(isResultJSON({ ok: false })).toBe(true)
  })

  it('rejects malformed input', () => {
    const badShapes = [
      null,
      1,
      'ok',
      {},
      { ok: true, data: 1 },
      { ok: true, error: 1 },
      { ok: false, value: 1 },
      { ok: 'true', value: 1 },
      { ok: 1, error: 1 },
    ]
    for (const bad of badShapes) expect(isResultJSON(bad), JSON.stringify(bad)).toBe(false)
  })

  it('ignores `value` / `error` inherited from a (polluted) prototype', () => {
    const inherited = (key: string) =>
      Object.assign(Object.create({ [key]: 'from prototype' }), { ok: key === 'value' })
    expect(isResultJSON(inherited('value'))).toBe(false)
    expect(isResultJSON(inherited('error'))).toBe(false)
  })

  it('ignores an inherited `ok`', () => {
    expect(isResultJSON(Object.assign(Object.create({ ok: true }), { value: 1 }))).toBe(false)
    expect(isResultJSON(Object.assign(Object.create({ ok: false }), { error: 1 }))).toBe(false)
  })

  it('fromJSON throws TypeError on malformed input, with that input as cause', () => {
    const json = JSON.parse('{"ok":true,"data":1}')
    expect(() => Result.fromJSON(json)).toThrow(new TypeError('result-ts:fromJSON', { cause: json }))
  })
})

describe('runtimes without Error.isError (older browsers)', () => {
  it('falls back to instanceof', async () => {
    const original = Object.getOwnPropertyDescriptor(Error, 'isError')
    if (!original) throw new Error('test needs a runtime with Error.isError')
    // @ts-expect-error: simulating a runtime that predates Error.isError
    delete Error.isError
    try {
      vi.resetModules()
      const fresh = await import('./result.ts')
      expect(
        fresh.Result.try(() => {
          throw new TypeError('t')
        }).unwrapErr() instanceof TypeError,
      ).toBeTruthy()
      expect(
        fresh.Result.try(() => {
          // oxlint-disable-next-line no-throw-literal -- non-Error throws are the case under test
          throw 's'
        }).unwrapErr().cause,
      ).toBe('s')
    } finally {
      Object.defineProperty(Error, 'isError', original)
    }
  })
})

describe('standalone exports', () => {
  it('are exactly the public API: no internal of core.ts leaks', async () => {
    const names =
      'Err Ok Result ResultPromise UnwrapError all assertErr assertOk err fromAsync fromJSON gen genAsync ' +
      'isResult isResultJSON isTagged matchTag ok setMessages taggedBy tryCatch wrap wrapAsync'
    expect(Object.keys(await import('./result.ts')).toSorted()).toEqual(names.split(' '))
  })

  it('are the namespace members', () => {
    expect([isResult, fromJSON, tryCatch, fromAsync, wrap, wrapAsync, all, gen, genAsync]).toEqual([
      Result.is,
      Result.fromJSON,
      Result.try,
      Result.fromAsync,
      Result.wrap,
      Result.wrapAsync,
      Result.all,
      Result.gen,
      Result.genAsync,
    ])
  })
})

describe('taggedBy', () => {
  type E = { _tag: 'NotFound'; id: number } | { _tag: 'Forbidden' }
  const { isTagged: is, matchTag: match, catchTag: recover } = taggedBy('_tag')
  const notFound = { _tag: 'NotFound', id: 1 } as E
  const forbidden = { _tag: 'Forbidden' } as E

  it('isTagged reads the given key', () => {
    expect(is(notFound, 'NotFound')).toBe(true)
    expect(is(forbidden, 'NotFound')).toBe(false)
    expect(is(null as unknown as E, 'NotFound')).toBe(false)
    expect(isTagged({ type: 'NotFound' }, 'NotFound')).toBe(true)
  })

  it('matchTag dispatches on the given key', () => {
    const handlers = { NotFound: (e: { id: number }) => `missing ${e.id}`, Forbidden: () => 'denied' }
    expect(match(notFound, handlers)).toBe('missing 1')
    expect(match(forbidden, handlers)).toBe('denied')
    expect(() => match({ _tag: 'constructor' } as unknown as E, handlers)).toThrow(TypeError)
  })

  it('catchTag recovers the matching variant only', () => {
    const r = (e: E): Result<number, E> => err(e)
    expect(recover(r(notFound), 'NotFound', e => ok(e.id)).unwrap()).toBe(1)
    expect(recover(r(forbidden), 'NotFound', () => ok(0)).unwrapErr()).toBe(forbidden)
    expect(recover(ok(5) as Result<number, E>, 'NotFound', () => ok(0)).unwrap()).toBe(5)
  })
})

describe('ResultPromise', () => {
  type NotFound = { type: 'NotFound' }
  const found = (n: number): ResultPromise<number, NotFound> => ResultPromise.from(Promise.resolve(ok(n)))
  const missing = (): ResultPromise<number, NotFound> => ResultPromise.from(err({ type: 'NotFound' }))

  it('is a Promise whose derived promises are plain Promises', async () => {
    const p = found(1)
    expect(p).toBeInstanceOf(Promise)
    expect(p.then(r => r)).not.toBeInstanceOf(ResultPromise)
    expect(ResultPromise.from(p)).toBe(p)
    expect('next' in p).toBe(false) // no helper leaks onto the public surface
    expect((await p).unwrap()).toBe(1)
  })

  it('map / mapErr / andThen / orElse accept sync and async callbacks', async () => {
    expect(
      await found(2)
        .map(n => n * 2)
        .unwrap(),
    ).toBe(4)
    expect(
      await found(2)
        .map(async n => n * 3)
        .unwrap(),
    ).toBe(6)
    expect((await missing().map(n => n * 2)).unwrapErr()).toEqual({ type: 'NotFound' })
    expect(
      await missing()
        .mapErr(async e => e.type)
        .match({ ok: () => '', err: e => e }),
    ).toBe('NotFound')
    expect(
      await found(1)
        .mapErr(e => e.type)
        .unwrap(),
    ).toBe(1)
    expect(
      await found(1)
        .andThen(async n => ok(n + 1))
        .unwrap(),
    ).toBe(2)
    expect(
      await found(1)
        .andThen(n => found(n + 2))
        .unwrap(),
    ).toBe(3)
    expect((await missing().andThen(n => ok(n))).isErr()).toBe(true)
    expect(
      await missing()
        .orElse(() => ok('fallback'))
        .unwrap(),
    ).toBe('fallback')
    expect(
      await found(1)
        .orElse(() => ok(0))
        .unwrap(),
    ).toBe(1)
  })

  it('catchTag recovers the matching variant only', async () => {
    type E = NotFound | { type: 'Forbidden' }
    const fail = (e: E) => ResultPromise.from(Promise.resolve(err(e) as Result<number, E>))
    expect(
      await fail({ type: 'NotFound' })
        .catchTag('NotFound', async () => ok(0))
        .unwrap(),
    ).toBe(0)
    expect((await fail({ type: 'Forbidden' }).catchTag('NotFound', () => ok(0))).unwrapErr()).toEqual({
      type: 'Forbidden',
    })
    expect(
      await found(7)
        .catchTag('NotFound', () => ok(0))
        .unwrap(),
    ).toBe(7)
  })

  it('inspect / inspectErr / unwrapOr / unwrapOrElse', async () => {
    const seen: unknown[] = []
    await found(1)
      .inspect(v => seen.push(v))
      .inspectErr(e => seen.push(e))
    await missing()
      .inspect(v => seen.push(v))
      .inspectErr(e => seen.push(e.type))
    expect(seen).toEqual([1, 'NotFound'])
    expect(await missing().unwrapOr(-1)).toBe(-1)
    expect(await missing().unwrapOrElse(e => e.type)).toBe('NotFound')
    await expect(missing().unwrap()).rejects.toBeInstanceOf(UnwrapError)
  })

  it('inspect / inspectErr wait for an async callback, and its rejection rejects the chain', async () => {
    const seen: string[] = []
    const later = (entry: string) => async () => {
      await Promise.resolve()
      seen.push(entry)
    }
    await found(1).inspect(later('ok')).inspectErr(later('never'))
    await missing().inspectErr(later('err')).inspect(later('never'))
    expect(seen).toEqual(['ok', 'err'])

    const boom = new Error('defect')
    const fail = async () => {
      throw boom
    }
    await expect(found(1).inspect(fail)).rejects.toBe(boom)
    await expect(missing().inspectErr(fail)).rejects.toBe(boom)
  })

  it('never catches: a throwing callback rejects', async () => {
    const boom = new Error('defect')
    await expect(
      found(1).map(() => {
        throw boom
      }),
    ).rejects.toBe(boom)
  })

  it('starts from a sync Result, and a step may return a Result or a promise of one', async () => {
    const half = (n: number) => (n % 2 ? err('odd') : Promise.resolve(ok(n / 2)))
    expect((await ResultPromise.from(ok(4)).andThen(half)).unwrap()).toBe(2)
    expect((await ResultPromise.from(ok(3)).andThen(half)).unwrapErr()).toBe('odd')
  })

  it('a rejected source rejects the chain and runs no callback', async () => {
    const boom = new Error('defect')
    const step = vi.fn()
    const source: AsyncResult<number, string> = Promise.reject(boom)
    await expect(ResultPromise.from(source).map(step).mapErr(step).unwrapOr(0)).rejects.toBe(boom)
    expect(step).not.toHaveBeenCalled()
  })

  it('works with genAsync and AsyncResult annotations', async () => {
    const total = await genAsync(async function* () {
      const a = yield* await found(1)
      const b = yield* await found(2).map(n => n * 10)
      return ok(a + b)
    })
    expect(total.unwrap()).toBe(21)
  })
})

describe('setMessages', () => {
  afterEach(() => {
    Result.setMessages({})
  })

  // Each call triggers one message of the library.
  const triggers = {
    unwrap: () => err('x').unwrap(),
    unwrapErr: () => ok(1).unwrapErr(),
    assertOk: () => assertOk(err('x')),
    assertErr: () => assertErr(ok(1)),
    matchTag: () => Result.matchTag({ type: 'a\nb' } as { type: never }, {}),
    fromJSON: () => fromJSON({} as never),
    gen: () =>
      gen(function* () {
        try {
          return ok(yield* err('x'))
        } finally {
          yield* err('again')
        }
      }),
    nonError: () => {
      throw tryCatch(() => {
        throw Object.create(null)
      }).unwrapErr()
    },
  } satisfies Record<keyof Messages, () => unknown>

  it.each(Object.entries(triggers))('%s: uses the custom text, and the default again after a reset', (key, trigger) => {
    const thrown = () => tryCatch(trigger).unwrapErr().message
    const original = thrown()
    setMessages({ [key]: key === 'matchTag' ? (tag: string) => `custom ${tag}` : 'custom' })
    expect(thrown()).toBe(key === 'matchTag' ? String.raw`custom "a\nb"` : 'custom')
    setMessages({})
    expect(thrown()).toBe(original)
  })

  it('genAsync uses the gen text', async () => {
    setMessages({ gen: 'custom' })
    await expect(
      genAsync(async function* () {
        try {
          return ok(yield* err('x'))
        } finally {
          yield* err('again')
        }
      }),
    ).rejects.toThrow('custom')
  })

  it('a message passed at the call wins, and the class and cause stay', () => {
    setMessages({ assertOk: 'custom', unwrap: 'custom' })
    expect(() => assertOk(err('x'), 'mine')).toThrow('mine')
    expect(() => err('x').expect('mine')).toThrow('mine')
    const e = tryCatch(() => err('x').unwrap()).unwrapErr()
    expect(e).toBeInstanceOf(UnwrapError)
    expect(e.cause).toBe('x')
  })

  it('copies the map: later changes to it have no effect', () => {
    const map = { unwrap: 'first' }
    setMessages(map)
    map.unwrap = 'second'
    expect(() => err('x').unwrap()).toThrow('first')
  })
})
