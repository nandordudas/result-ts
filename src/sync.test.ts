// The synchronous helpers: assertions, the JSON form, tagged errors, `tryCatch` / `wrap`, `all` and `gen`.
// Custom error texts are not covered here: an error shows its key.

import { runInNewContext } from 'node:vm'

import { describe, expect, it, vi } from 'vitest'

import { raise, thrownBy } from '../test/throwing.ts'
import type { AnyResult, Err, Result } from './result.ts'
import {
  all,
  assertErr,
  assertOk,
  err,
  fromJSON,
  gen,
  isResultJSON,
  matchTag,
  ok,
  taggedBy,
  tryCatch,
  UnwrapError,
  wrap,
} from './result.ts'

type Check = (r: AnyResult, message?: string) => void
describe.each([
  { name: 'assertOk', check: assertOk as Check, pass: ok(1), fail: (payload: object) => err(payload) },
  { name: 'assertErr', check: assertErr as Check, pass: err('e'), fail: (payload: object) => ok(payload) },
])('$name', ({ name, check, pass, fail }) => {
  it('passes silently on the expected case', () => {
    expect(check(pass)).toBeUndefined()
  })

  it.each([
    { title: 'its key as the message', own: undefined, message: `result-ts:${name}` },
    { title: 'the message given at the call', own: 'config must load', message: 'config must load' },
  ])('otherwise throws UnwrapError with the payload as cause and $title', ({ own, message }) => {
    const payload = { id: 7 }
    const thrown = thrownBy(() => check(fail(payload), own))
    expect(thrown).toStrictEqual(new UnwrapError(message, { cause: payload }))
    expect(thrown.cause).toBe(payload)
  })
})

describe('isResultJSON', () => {
  it.each([
    { title: 'a value', input: { ok: true, value: 1 } },
    { title: 'an error', input: { ok: false, error: 'e' } },
    { title: 'an undefined value', input: { ok: true, value: undefined } },
    { title: 'a null error', input: { ok: false, error: null } },
    { title: 'a lone ok: true, as JSON drops an undefined value', input: { ok: true } },
    { title: 'a lone ok: false, as JSON drops an undefined error', input: { ok: false } },
    { title: 'extra fields beside the payload', input: { ok: true, value: 1, at: 'now' } },
    { title: 'an object without a prototype', input: Object.assign(Object.create(null), { ok: true, value: 1 }) },
  ])('accepts $title', ({ input }) => {
    expect(isResultJSON(input)).toBe(true)
  })

  const heir = (inherited: object, own: object): object => Object.assign(Object.create(inherited), own)

  it.each([
    { title: 'undefined', input: undefined },
    { title: 'null', input: null },
    { title: 'a number', input: 1 },
    { title: 'a string', input: 'ok' },
    { title: 'a function carrying the fields', input: Object.assign(() => 0, { ok: true, value: 1 }) },
    { title: 'an empty object', input: {} },
    { title: 'a string as ok', input: { ok: 'true', value: 1 } },
    { title: 'a number as ok', input: { ok: 1, value: 1 } },
    { title: 'a payload without ok', input: { value: 1 } },
    { title: 'ok: true with another field instead of value', input: { ok: true, data: 1 } },
    { title: 'ok: true with an error', input: { ok: true, error: 1 } },
    { title: 'ok: false with a value', input: { ok: false, value: 1 } },
    { title: 'an inherited ok', input: heir({ ok: true }, { value: 1 }) },
    { title: 'an inherited ok and nothing else', input: heir({ ok: true }, {}) },
    { title: 'an inherited value', input: heir({ value: 1 }, { ok: true }) },
    { title: 'an inherited error', input: heir({ error: 1 }, { ok: false }) },
  ])('rejects $title', ({ input }) => {
    expect(isResultJSON(input)).toBe(false)
  })
})

describe('fromJSON', () => {
  it.each([
    { title: 'an Ok from a value', json: { ok: true, value: 5 } as const, result: ok(5) },
    { title: 'an Err from an error', json: { ok: false, error: 'boom' } as const, result: err('boom') },
    { title: 'an Ok of undefined from a lone ok: true', json: JSON.parse('{"ok":true}'), result: ok(undefined) },
    { title: 'an Err of undefined from a lone ok: false', json: JSON.parse('{"ok":false}'), result: err(undefined) },
  ])('rebuilds $title', ({ json, result }) => {
    expect(fromJSON(json)).toStrictEqual(result)
  })

  it.each([
    { side: 'value', ok: true },
    { side: 'error', ok: false },
  ])('keeps the $side itself, not a copy', ({ side, ok: isOk }) => {
    const payload = { id: 7 }
    const result = fromJSON<object, object>({ ok: isOk, [side]: payload } as never)
    expect(result.match({ ok: value => value, err: error => error })).toBe(payload)
  })

  it('throws a TypeError with the input as cause on a malformed shape', () => {
    const input = { ok: true, error: 1 }
    const thrown = thrownBy(() => fromJSON(input as never))
    expect(thrown).toStrictEqual(new TypeError('result-ts:fromJSON', { cause: input }))
    expect(thrown.cause).toBe(input)
  })
})

const symbolTag: unique symbol = Symbol('tag')
type Failure = { type: 'Missing'; id: number } | { type: 2 } | { type: typeof symbolTag }

describe('matchTag', () => {
  it.each<{ title: string; error: Failure; result: string }>([
    { title: 'string', error: { type: 'Missing', id: 7 }, result: 'missing' },
    { title: 'number', error: { type: 2 }, result: 'two' },
    { title: 'symbol', error: { type: symbolTag }, result: 'symbol' },
  ])('calls only the handler of a $title tag, with the error, and returns its result', ({ error, result }) => {
    const handlers = { Missing: vi.fn(() => 'missing'), 2: vi.fn(() => 'two'), [symbolTag]: vi.fn(() => 'symbol') }
    expect(matchTag(error, handlers)).toBe(result)
    const calls = [handlers.Missing, handlers[2], handlers[symbolTag]].flatMap(handler => handler.mock.calls)
    expect(calls).toStrictEqual([[error]])
  })

  it.each(['Unknown', 'constructor', 'toString', '__proto__'])(
    'throws a TypeError with the error as cause for the tag "%s", which has no own handler',
    tag => {
      const error = { type: tag } as unknown as { type: 'Known' }
      const known = vi.fn()
      const thrown = thrownBy(() => matchTag(error, { Known: known }))
      expect(thrown).toStrictEqual(new TypeError('result-ts:matchTag', { cause: error }))
      expect(thrown.cause).toBe(error)
      expect(known).not.toHaveBeenCalled()
    },
  )

  it('does not call a handler that is only inherited', () => {
    const inherited = vi.fn()
    const handlers = Object.create({ Missing: inherited }) as { Missing: () => void }
    expect(() => matchTag({ type: 'Missing' }, handlers)).toThrow(TypeError)
    expect(inherited).not.toHaveBeenCalled()
  })
})

describe('taggedBy', () => {
  type Missing = { _tag: 'Missing'; type: 'Denied'; id: number }
  type Denied = { _tag: 'Denied'; type: 'Missing' }
  // `type` says the opposite of `_tag`, so reading the wrong field shows.
  const missing: Missing = { _tag: 'Missing', type: 'Denied', id: 7 }
  const denied: Denied = { _tag: 'Denied', type: 'Missing' }
  const tags = taggedBy('_tag')
  const fail = (error: Missing | Denied): Result<number, Missing | Denied> => err(error)

  it.each([
    { title: 'the tag in the given field', value: missing, expected: true },
    { title: 'another tag, even if `type` matches', value: denied, expected: false },
    { title: 'an object without the field', value: {}, expected: false },
    { title: 'a field that only converts to the tag', value: { _tag: ['Missing'] }, expected: false },
    { title: 'null', value: null, expected: false },
    { title: 'undefined', value: undefined, expected: false },
  ])('isTagged answers $expected for $title', ({ value, expected }) => {
    expect(tags.isTagged(value as Missing | Denied, 'Missing')).toBe(expected)
  })

  it('isTagged answers false for a primitive, even one that has the field', () => {
    expect(taggedBy('length').isTagged('abc' as unknown as { length: number }, 3)).toBe(false)
  })

  it('matchTag dispatches on the given field, with the error as the only argument', () => {
    const handlers = { Missing: vi.fn((e: Missing) => e.id), Denied: vi.fn(() => 0) }
    expect(tags.matchTag(missing as Missing | Denied, handlers)).toBe(7)
    expect(handlers.Missing).toHaveBeenCalledExactlyOnceWith(missing)
    expect(handlers.Denied).not.toHaveBeenCalled()
  })

  it('matchTag refuses a tag without an own handler, like the plain matchTag', () => {
    const error = { _tag: 'toString' } as unknown as Missing
    expect(thrownBy(() => tags.matchTag(error, { Missing: () => 0 }))).toStrictEqual(
      new TypeError('result-ts:matchTag', { cause: error }),
    )
  })

  it('catchTag hands a matching error to the handler and returns its Result', () => {
    const recovered = ok(0)
    const handler = vi.fn(() => recovered)
    expect(tags.catchTag(fail(missing), 'Missing', handler)).toBe(recovered)
    expect(handler).toHaveBeenCalledExactlyOnceWith(missing)
  })

  it.each([
    { title: 'an Ok', result: ok(1) as Result<number, Missing | Denied> },
    { title: 'an Err with another tag', result: fail(denied) },
    { title: 'an Err that is not an object', result: fail('Missing' as never) },
  ])('catchTag passes $title through as the same instance', ({ result }) => {
    const handler = vi.fn(() => ok(0))
    expect(tags.catchTag(result, 'Missing', handler)).toBe(result)
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('tryCatch', () => {
  it('returns Ok of what the function returns, without calling the mapper', () => {
    const value = { n: 1 }
    const f = vi.fn(() => value)
    const onThrow = vi.fn()
    expect(tryCatch(f, onThrow).unwrap()).toBe(value)
    expect(f).toHaveBeenCalledExactlyOnceWith()
    expect(onThrow).not.toHaveBeenCalled()
  })

  class HttpError extends Error {}

  it.each([
    { title: 'an Error', thrown: new Error('e') },
    { title: 'a subclass of Error', thrown: new HttpError('404') },
    { title: 'an Error from another realm', thrown: runInNewContext('new TypeError("far")') as Error },
    { title: 'an error made without calling Error, as before ES2015', thrown: Object.create(Error.prototype) as Error },
  ])('keeps $title as the error', ({ thrown }) => {
    expect(tryCatch(raise(thrown)).unwrapErr()).toBe(thrown)
  })

  it.each([
    { title: 'a string', thrown: 'plain', message: 'plain' },
    { title: 'a number', thrown: Number.NaN, message: 'NaN' },
    { title: 'undefined', thrown: undefined, message: 'undefined' },
    { title: 'null', thrown: null, message: 'null' },
    { title: 'a symbol', thrown: Symbol('s'), message: 'Symbol(s)' },
    { title: 'a bigint', thrown: 10n, message: '10' },
    { title: 'a plain object', thrown: { message: 'not an Error' }, message: '[object Object]' },
    { title: 'a null-prototype object', thrown: Object.create(null) as object, message: 'result-ts:nonError' },
    { title: 'an object whose toString throws', thrown: { toString: raise('no') }, message: 'result-ts:nonError' },
  ])('wraps $title in an Error that has it as cause', ({ thrown, message }) => {
    const error = tryCatch(raise(thrown)).unwrapErr()
    expect(error).toStrictEqual(new Error(message, { cause: thrown }))
    expect(Object.hasOwn(error, 'cause')).toBe(true)
    expect(error.cause).toBe(thrown)
  })

  it('wraps even a revoked Proxy, for which `instanceof` throws', () => {
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()
    const error = tryCatch(raise(proxy)).unwrapErr()
    expect(error.message).toBe('result-ts:nonError')
    expect(error.cause === proxy).toBe(true)
  })

  it('gives the mapper the thrown value itself, and returns Err of its result', () => {
    const thrown = { code: 1 }
    const mapped = { type: 'Mapped' }
    const onThrow = vi.fn(() => mapped)
    const f = vi.fn(raise(thrown))
    expect(tryCatch(f, onThrow).unwrapErr()).toBe(mapped)
    expect(f).toHaveBeenCalledExactlyOnceWith()
    expect(onThrow).toHaveBeenCalledExactlyOnceWith(thrown)
  })

  it('stays an Err when the mapper returns undefined', () => {
    expect(tryCatch(raise('x'), () => undefined)).toStrictEqual(err(undefined))
  })

  it.each([
    { name: 'tryCatch', run: tryCatch },
    { name: 'wrap', run: (f: () => never, onThrow: () => never) => wrap(f, onThrow)() },
  ])('$name lets an exception from the mapper through: a defect', ({ run }) => {
    const defect = new RangeError('bug in the mapper')
    expect(thrownBy(() => run(raise('x'), raise(defect)))).toBe(defect)
  })

  const boom = new Error('boom')
  const thunks: (() => number)[] = [() => 1, raise(boom)]

  it.each([
    { name: 'tryCatch', results: () => thunks.map(tryCatch) },
    { name: 'wrap', results: () => thunks.map(wrap).map(f => f()) },
  ])('$name ignores the index that Array#map passes as the mapper', ({ results }) => {
    expect(results()).toStrictEqual([ok(1), err(boom)])
  })
})

describe('wrap', () => {
  it('runs the function only when the wrapper is called, with the same arguments', () => {
    const f = vi.fn((a: number, b: number) => a + b)
    const add = wrap(f)
    expect(f).not.toHaveBeenCalled()
    expect(add(1, 2)).toStrictEqual(ok(3))
    expect(f).toHaveBeenCalledExactlyOnceWith(1, 2)
  })

  it('runs the function anew on every call, with the `this` of that call', () => {
    const query = wrap(function (this: { name: string }) {
      return this.name
    })
    expect(query.call({ name: 'first' })).toStrictEqual(ok('first'))
    expect(query.call({ name: 'second' })).toStrictEqual(ok('second'))
  })

  it('turns a throw into an Err', () => {
    expect(wrap(raise('s'))()).toStrictEqual(err(new Error('s', { cause: 's' })))
  })

  it('applies the given mapper to the thrown value', () => {
    const onThrow = vi.fn(() => 'mapped')
    expect(wrap(raise('s'), onThrow)()).toStrictEqual(err('mapped'))
    expect(onThrow).toHaveBeenCalledExactlyOnceWith('s')
  })
})

describe('all', () => {
  it.each([
    { title: 'a tuple into an array, in order', run: () => all([ok(1), ok('a')]), value: [1, 'a'] },
    { title: 'a Set into an array', run: () => all(new Set([ok(1), ok(2)])), value: [1, 2] },
    { title: 'a one-shot iterator into an array', run: () => all([ok(1), ok(2)].values()), value: [1, 2] },
    { title: 'a record into a record', run: () => all({ a: ok(1), b: ok('x') }), value: { a: 1, b: 'x' } },
    { title: 'an empty array into an empty array', run: () => all([]), value: [] },
    { title: 'an empty record into an empty record', run: () => all({}), value: {} },
  ])('collects $title', ({ run, value }) => {
    expect(run()).toStrictEqual(ok(value))
  })

  const first = err('first')
  const second = err('second')

  it.each([
    { title: 'an array', run: () => all([ok(1), first, second]) },
    { title: 'a record, in key order', run: () => all({ z: ok(1), b: first, a: second }) },
  ])('returns the first Err itself from $title', ({ run }) => {
    expect(run()).toBe(first)
  })

  it('stops reading at the first Err and closes the iterator', () => {
    const log: string[] = []
    function* source() {
      try {
        yield ok(1)
        yield first
        log.push('read on')
      } finally {
        log.push('closed')
      }
    }
    expect(all(source())).toBe(first)
    expect(log).toStrictEqual(['closed'])
  })

  it('keeps the key order of a record', () => {
    expect(Object.keys(all({ b: ok(1), c: ok(2), a: ok(3) }).unwrap())).toStrictEqual(['b', 'c', 'a'])
  })

  it('keeps an optional key that is present but undefined', () => {
    // Without `exactOptionalPropertyTypes` this needs no cast.
    const input = { a: ok(1), b: undefined } as object as { a: Result<number>; b?: Result<number> }
    expect(all(input)).toStrictEqual(ok({ a: 1, b: undefined }))
  })

  it('takes only the own enumerable keys of a record, as Object.entries does', () => {
    const record = Object.assign(Object.create({ inherited: first }) as object, { a: ok(1) })
    Object.defineProperty(record, 'hidden', { value: first })
    expect(all(record)).toStrictEqual(ok({ a: 1 }))
  })

  it('ignores symbol keys, even one that holds an Err', () => {
    expect(all({ a: ok(1), [Symbol('s')]: first })).toStrictEqual(ok({ a: 1 }))
  })

  it('keeps a "__proto__" key as an own key instead of replacing the prototype', () => {
    const value = all(Object.fromEntries([['__proto__', ok({ isAdmin: true })]])).unwrap()
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
    expect(Object.getOwnPropertyDescriptor(value, '__proto__')?.value).toStrictEqual({ isAdmin: true })
  })

  it.each([
    { title: 'array', input: Object.freeze([ok(1)]), value: [1] },
    { title: 'record', input: Object.freeze({ a: ok(1) }), value: { a: 1 } },
  ])('does not modify its input, so a frozen $title works', ({ input, value }) => {
    expect(all(input as never)).toStrictEqual(ok(value))
  })
})

describe('gen', () => {
  it.each([
    { kind: 'an object', self: { name: 'self' } },
    { kind: 'a function, such as a class in a static method', self: class self {} },
  ])('runs the body with $kind given first as its `this`', ({ self }) => {
    const seen = gen(self, function* () {
      return ok([this, yield* ok(this.name)] as const)
    })
    expect(seen.unwrap()[0]).toBe(self)
    expect(seen.unwrap()[1]).toBe('self')
  })

  it('takes a second argument that is not a function for no body, such as the index Array#map passes', () => {
    const body = function* () {
      return ok(yield* ok(1))
    }
    expect([body].map(gen as (body: unknown) => Result<unknown, unknown>)).toStrictEqual([ok(1)])
  })

  const resource = (name: string, log: string[]): Disposable => ({
    [Symbol.dispose]: () => log.push(`dispose ${name}`),
  })

  it("unwraps each Ok and returns the body's own Result", () => {
    const sum = ok(3)
    const seen = vi.fn()
    const result = gen(function* () {
      seen(yield* ok(1), yield* ok(2))
      return sum
    })
    expect(result).toBe(sum)
    expect(seen).toHaveBeenCalledExactlyOnceWith(1, 2)
  })

  it('returns an Err that the body returns', () => {
    const failed = err('negative')
    expect(
      gen(function* () {
        yield* ok(1)
        return failed
      }),
    ).toBe(failed)
  })

  it('ends the body at the first Err and returns that Err itself', () => {
    const failed = err('first')
    const after = vi.fn()
    const result = gen(function* () {
      yield* failed
      after()
      return ok(1)
    })
    expect(result).toBe(failed)
    expect(after).not.toHaveBeenCalled()
  })

  it('disposes `using` resources in reverse order and runs finally before it returns', () => {
    const log: string[] = []
    gen(function* () {
      try {
        using _a = resource('a', log)
        using _b = resource('b', log)
        yield* err('stop')
        return ok(1)
      } finally {
        log.push('finally')
      }
    })
    expect(log).toStrictEqual(['dispose b', 'dispose a', 'finally'])
  })

  it('returns the first Err even when a finally block returns another Result', () => {
    const failed = err('first')
    const result = gen(function* () {
      try {
        yield* failed
        return ok(1)
      } finally {
        // oxlint-disable-next-line no-unsafe-finally -- the case under test
        return ok(2)
      }
    })
    expect(result).toBe(failed)
  })

  it.each([
    {
      title: 'the body',
      body: (defect: Error) =>
        function* () {
          yield* ok(1)
          throw defect
        },
    },
    {
      title: 'a finally block after an Err',
      body: (defect: Error) =>
        function* () {
          try {
            yield* err('stop')
            return ok(1)
          } finally {
            raise(defect)()
          }
        },
    },
    {
      title: 'a disposer after an Err',
      body: (defect: Error) =>
        function* () {
          using _a = { [Symbol.dispose]: raise(defect) }
          yield* err('stop')
          return ok(1)
        },
    },
  ])('lets an exception from $title through unchanged', ({ body }) => {
    const defect = new RangeError('bug')
    expect(thrownBy(() => gen(body(defect)))).toBe(defect)
  })

  it('nests: an inner Err is a value to the outer body, and yield* passes that same Err on', () => {
    const failed = err('inner')
    const seen = vi.fn()
    const result = gen(function* () {
      const inner = gen(function* () {
        return ok(yield* failed)
      })
      seen(inner)
      return ok(yield* inner)
    })
    expect(seen).toHaveBeenCalledExactlyOnceWith(failed)
    expect(result).toBe(failed)
  })

  it('runs many steps without growing the stack', () => {
    const result = gen(function* () {
      let total = 0
      for (let i = 0; i < 100_000; i++) total += yield* ok(1)
      return ok(total)
    })
    expect(result).toStrictEqual(ok(100_000))
  })

  describe('with a yield* on another Err inside finally', () => {
    const first = { code: 'first' }
    const defect = new Error('result-ts:gen', { cause: first })

    it('throws at that line, with the first error as cause, and still runs the cleanup around it', () => {
      const log: string[] = []
      const thrown = thrownBy(() =>
        gen(function* () {
          using _a = resource('a', log)
          try {
            try {
              yield* err(first)
              return ok(1)
            } finally {
              yield* err('second')
              log.push('rest of the block')
            }
          } finally {
            log.push('outer finally')
          }
        }),
      )
      expect(thrown).toStrictEqual(defect)
      expect(thrown.cause).toBe(first)
      expect(log).toStrictEqual(['outer finally', 'dispose a'])
    })

    it.each([
      {
        title: 'the body catches it',
        *body(this: void) {
          try {
            yield* err(first)
            return ok(1)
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
        *body(this: void) {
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
    ])('throws even if $title', ({ body }) => {
      expect(thrownBy(() => gen<Err<never, unknown>, Result<number, never>>(body))).toStrictEqual(defect)
    })

    it('throws both errors when a disposer throws too', () => {
      const broken = new Error('disposer')
      const thrown = thrownBy(() =>
        gen(function* () {
          using _a = { [Symbol.dispose]: raise(broken) }
          try {
            yield* err(first)
            return ok(1)
          } finally {
            yield* err('second')
          }
        }),
      )
      expect(thrown).toMatchObject({ name: 'SuppressedError', error: broken, suppressed: defect })
    })
  })
})
