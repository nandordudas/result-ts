// The Result classes: ok / err, every method of Ok and Err, UnwrapError, the brand behind instanceof and
// Result.is, tags, iteration, the plain form, and how results behave under test matchers.
import { describe, expect, it, vi } from 'vitest'

import { raise, thrownBy } from '../test/throwing.ts'
import { Err, err, isResult, isTagged, Ok, ok, UnwrapError } from './result.ts'
import type { Result } from './result.ts'

type Callback = (payload: unknown) => any

const payload = { type: 'A' as const, id: 1 }
const falsy = [undefined, null, 0, '', false, Number.NaN]

/** Every method that takes a callback, on the side that calls it. */
const callers: { method: string; run: (f: Callback) => unknown }[] = [
  { method: 'Ok.map', run: f => ok(payload).map(f) },
  { method: 'Ok.andThen', run: f => ok(payload).andThen(f) },
  { method: 'Ok.inspect', run: f => ok(payload).inspect(f) },
  { method: 'Ok.match', run: f => ok(payload).match({ ok: f, err: vi.fn() }) },
  { method: 'Err.mapErr', run: f => err(payload).mapErr(f) },
  { method: 'Err.orElse', run: f => err(payload).orElse(f) },
  { method: 'Err.catchTag', run: f => err(payload).catchTag('A', f) },
  { method: 'Err.inspectErr', run: f => err(payload).inspectErr(f) },
  { method: 'Err.match', run: f => err(payload).match({ ok: vi.fn(), err: f }) },
  { method: 'Err.unwrapOrElse', run: f => err(payload).unwrapOrElse(f) },
]

describe('ok / err', () => {
  it('ok(value) is an Ok holding that very value', () => {
    const r = ok(payload)

    expect(r).toBeInstanceOf(Ok)
    expect(r.ok).toBe(true)
    expect(r.isOk()).toBe(true)
    expect(r.isErr()).toBe(false)
    expect((r as Ok<object>).value).toBe(payload)
  })

  it('err(error) is an Err holding that very error', () => {
    const r = err(payload)

    expect(r).toBeInstanceOf(Err)
    expect(r.ok).toBe(false)
    expect(r.isOk()).toBe(false)
    expect(r.isErr()).toBe(true)
    expect((r as Err<never, object>).error).toBe(payload)
  })

  it('ok() without a value holds undefined', () => {
    expect(ok().isOk()).toBe(true)
    expect(ok().unwrap()).toBe(undefined)
  })
})

describe('the side that applies', () => {
  it.each(callers)('$method calls its callback once, with the payload as the only argument', ({ run }) => {
    const f = vi.fn<Callback>(() => ok(0))

    run(f)

    expect(f).toHaveBeenCalledExactlyOnceWith(payload)
    expect(f.mock.calls[0]?.[0]).toBe(payload)
  })

  it.each(callers)('$method lets what its callback throws through, unchanged', ({ run }) => {
    const defect = { message: 'defect' }

    expect(thrownBy(() => run(raise(defect)))).toBe(defect)
  })

  it('map and mapErr wrap what the callback returns, a Result included: no flattening', () => {
    expect(ok(1).map(() => ok(2))).toStrictEqual(ok(ok(2)))
    expect(err(1).mapErr(() => err(2))).toStrictEqual(err(err(2)))
  })

  it('a promise returned by a callback is the payload itself: nothing is awaited', () => {
    const promise = Promise.resolve(1)

    expect((ok(0).map(() => promise) as Ok<Promise<number>>).value).toBe(promise)
    expect((err(0).mapErr(() => promise) as Err<never, Promise<number>>).error).toBe(promise)
    expect(ok(0).match({ ok: () => promise, err: vi.fn() })).toBe(promise)
    expect(err(0).match({ ok: vi.fn(), err: () => promise })).toBe(promise)
    expect(err(0).unwrapOrElse(() => promise)).toBe(promise)
  })

  it.each([
    { method: 'Ok.andThen', run: (next: Result<number, string>) => ok(1).andThen(() => next) },
    { method: 'Err.orElse', run: (next: Result<number, string>) => err(1).orElse(() => next) },
    { method: 'Err.catchTag', run: (next: Result<number, string>) => err({ type: 'A' }).catchTag('A', () => next) },
  ])('$method returns the very Result its callback returns, Ok or Err', ({ run }) => {
    const success = ok<number, string>(2)
    const failure = err<string, number>('next')

    expect(run(success)).toBe(success)
    expect(run(failure)).toBe(failure)
  })

  it.each([
    { method: 'Ok.match', run: () => ok(1).match({ ok: () => payload, err: vi.fn() }) },
    { method: 'Err.match', run: () => err(1).match({ ok: vi.fn(), err: () => payload }) },
    { method: 'Err.unwrapOrElse', run: () => err(1).unwrapOrElse(() => payload) },
    { method: 'Ok.unwrap', run: () => ok(payload).unwrap() },
    { method: 'Ok.expect', run: () => ok(payload).expect('unused') },
    { method: 'Ok.unwrapOr', run: () => ok(payload).unwrapOr(0) },
    { method: 'Ok.unwrapOrElse', run: () => ok(payload).unwrapOrElse(() => 0) },
    { method: 'Err.unwrapErr', run: () => err(payload).unwrapErr() },
    { method: 'Err.unwrapOr', run: () => err(1).unwrapOr(payload) },
  ])('$method returns its value as it is', ({ run }) => {
    expect(run()).toBe(payload)
  })

  it.each([
    { method: 'inspect', result: ok(1), run: (r: Result<number, number>, f: Callback) => r.inspect(f) },
    { method: 'inspectErr', result: err(1), run: (r: Result<number, number>, f: Callback) => r.inspectErr(f) },
  ])('$method returns the same instance, even when its callback returns a promise', ({ result, run }) => {
    expect(run(result, () => Promise.resolve(2))).toBe(result)
  })

  it('map and mapErr leave the Result they were called on unchanged', () => {
    const success = ok(1)
    const failure = err(1)

    success.map(n => n + 1)
    failure.mapErr(n => n + 1)

    expect(success.unwrap()).toBe(1)
    expect(failure.unwrapErr()).toBe(1)
  })
})

describe('the other side passes through', () => {
  // The Ok holds a tagged value: catchTag must look at errors only.
  const success = ok({ type: 'A' as const })
  const failure = err({ type: 'A' as const })

  it.each([
    { method: 'Err.map', result: failure, run: (f: Callback) => failure.map(f) },
    { method: 'Err.andThen', result: failure, run: (f: Callback) => failure.andThen(f) },
    { method: 'Err.inspect', result: failure, run: (f: Callback) => failure.inspect(f) },
    { method: 'Ok.mapErr', result: success, run: (f: Callback) => success.mapErr(f) },
    { method: 'Ok.orElse', result: success, run: (f: Callback) => success.orElse(f) },
    { method: 'Ok.catchTag', result: success, run: (f: Callback) => success.catchTag('A' as never, f) },
    { method: 'Ok.inspectErr', result: success, run: (f: Callback) => success.inspectErr(f) },
  ])('$method returns the very same instance and does not call the callback', ({ result, run }) => {
    const f = vi.fn<Callback>()

    expect(run(f)).toBe(result)
    expect(f).not.toHaveBeenCalled()
  })

  it('match does not call the handler of the other side', () => {
    const onOk = vi.fn()
    const onErr = vi.fn()

    success.match({ ok: vi.fn(), err: onErr })
    failure.match({ ok: onOk, err: vi.fn() })

    expect(onOk).not.toHaveBeenCalled()
    expect(onErr).not.toHaveBeenCalled()
  })

  it('unwrapOrElse on an Ok does not compute a fallback', () => {
    const fallback = vi.fn()

    success.unwrapOrElse(fallback)

    expect(fallback).not.toHaveBeenCalled()
  })
})

describe('unwrap / expect / unwrapErr on the wrong side', () => {
  const wrongSide: { method: string; message: string; run: (held: unknown) => unknown }[] = [
    { method: 'Err.unwrap', message: 'result-ts:unwrap', run: held => err(held).unwrap() },
    { method: 'Err.expect', message: 'config port', run: held => err(held).expect('config port') },
    { method: 'Ok.unwrapErr', message: 'result-ts:unwrapErr', run: held => ok(held).unwrapErr() },
  ]

  it.each(wrongSide)('$method throws an UnwrapError saying "$message", caused by the payload', ({ run, message }) => {
    const thrown = thrownBy(() => run(payload))

    expect(thrown).toBeInstanceOf(UnwrapError)
    expect(thrown.message).toBe(message)
    expect(thrown.cause).toBe(payload)
  })

  it.each(wrongSide)('$method records a falsy payload as the cause too', ({ run }) => {
    for (const held of falsy) {
      const thrown = thrownBy(() => run(held))

      expect(Object.hasOwn(thrown, 'cause')).toBe(true)
      expect(thrown.cause).toBe(held)
    }
  })

  it('match calls a handler as a method of the handlers object', () => {
    class Labels {
      readonly prefix = '>'

      ok(value: number) {
        return `${this.prefix}${value}`
      }

      err(error: string) {
        return `${this.prefix}${error}`
      }
    }
    expect(ok(1).match(new Labels())).toBe('>1')
    expect(err('no').match(new Labels())).toBe('>no')
  })

  it('toJSON keeps the very payload, even one with a toJSON of its own', () => {
    const date = new Date(0)
    expect(ok(date).toJSON()).toHaveProperty('value', date)
    expect(err(date).toJSON()).toHaveProperty('error', date)
  })

  it('UnwrapError is an Error named on its prototype, like the built-in errors', () => {
    const error = new UnwrapError('boom')

    expect(error).toBeInstanceOf(Error)
    expect(Object.hasOwn(error, 'name')).toBe(false)
    expect(String(error)).toBe('UnwrapError: boom')
  })
})

describe('a falsy payload is an ordinary payload', () => {
  it.each(falsy)('ok(%o) is a success everywhere', value => {
    const r = ok(value)
    const seen = vi.fn()

    r.inspect(seen)

    expect(r.isOk()).toBe(true)
    expect(seen).toHaveBeenCalledExactlyOnceWith(value)
    expect(r.unwrap()).toBe(value)
    expect(r.expect('unused')).toBe(value)
    expect(r.unwrapOr('fallback')).toBe(value)
    expect(r.unwrapOrElse(() => 'fallback')).toBe(value)
    expect(r.map(v => v)).toStrictEqual(ok(value))
    expect(r.andThen(v => ok(v))).toStrictEqual(ok(value))
    expect(r.match({ ok: v => v, err: () => 'fallback' })).toBe(value)
    expect(r.toJSON()).toStrictEqual({ ok: true, value })
  })

  it.each(falsy)('err(%o) is a failure everywhere', error => {
    const r = err(error)
    const seen = vi.fn()

    r.inspectErr(seen)

    expect(r.isErr()).toBe(true)
    expect(seen).toHaveBeenCalledExactlyOnceWith(error)
    expect(r.unwrapErr()).toBe(error)
    expect(r.unwrapOr('fallback')).toBe('fallback')
    expect(r.unwrapOrElse(e => e)).toBe(error)
    expect(r.mapErr(e => e)).toStrictEqual(err(error))
    expect(r.orElse(e => err(e))).toStrictEqual(err(error))
    expect(r.match({ ok: () => 'fallback', err: e => e })).toBe(error)
    expect([...r]).toStrictEqual([r])
    expect(r.toJSON()).toStrictEqual({ ok: false, error })
  })
})

describe('a falsy fallback', () => {
  it.each(falsy)('unwrapOr(%o) on an Err returns it as it is', fallback => {
    expect(err('e').unwrapOr(fallback)).toBe(fallback)
  })
})

describe('isTagged / catchTag', () => {
  class NotFound {
    get type() {
      return 'NotFound' as const
    }
  }

  it.each([
    { title: 'a plain object', value: { type: 'NotFound' }, tag: 'NotFound' },
    { title: 'a class with a type getter', value: new NotFound(), tag: 'NotFound' },
    { title: 'an Error with a type', value: Object.assign(new Error('x'), { type: 'NotFound' }), tag: 'NotFound' },
    { title: 'the number tag 0', value: { type: 0 }, tag: 0 },
  ])('recognizes $title', ({ value, tag }) => {
    const recovered = ok('recovered')

    expect(isTagged(value, tag)).toBe(true)
    expect(err(value).catchTag(tag as never, () => recovered)).toBe(recovered)
  })

  it.each([
    { title: 'another tag', value: { type: 'Conflict' } },
    { title: 'the number tag 0 asked for as a string', value: { type: 0 }, tag: '0' },
    { title: 'another discriminant field', value: { kind: 'NotFound' } },
    { title: 'the tag itself as a string', value: 'NotFound' },
    { title: 'a number', value: 404 },
    { title: 'null', value: null },
    { title: 'undefined', value: undefined },
    { title: 'a function with a type field', value: Object.assign(() => {}, { type: 'NotFound' }) },
  ])('does not match $title, so catchTag passes it through', ({ value, tag = 'NotFound' }) => {
    const r = err(value)
    const recover = vi.fn()

    expect(isTagged(value, tag as never)).toBe(false)
    expect(r.catchTag(tag as never, recover)).toBe(r)
    expect(recover).not.toHaveBeenCalled()
  })
})

describe('iteration', () => {
  it('an Ok yields nothing: yield* evaluates to its value at once', () => {
    const steps = (function* () {
      return yield* ok(payload)
    })()

    expect(steps.next()).toStrictEqual({ done: true, value: payload })
  })

  it('an Err yields itself once, and can be iterated to the end without throwing', () => {
    const r = err('e')

    const items = [...r]

    expect(items).toHaveLength(1)
    expect(items[0]).toBe(r)
  })

  it('a Result can be iterated again, with the same outcome', () => {
    const success = ok(1)
    const failure = err('e')
    const read = () => success[Symbol.iterator]().next()

    expect([read(), read()]).toStrictEqual([
      { done: true, value: 1 },
      { done: true, value: 1 },
    ])
    expect([...failure, ...failure]).toStrictEqual([failure, failure])
  })
})

describe('instanceof Ok / Err and isResult', () => {
  it.each([
    { title: 'an Ok', value: ok(1), isOk: true, isErr: false },
    { title: 'an Err', value: err(1), isOk: false, isErr: true },
  ])('$title is a Result of its own class only', ({ value, isOk, isErr }) => {
    expect(value instanceof Ok).toBe(isOk)
    expect(value instanceof Err).toBe(isErr)
    expect(isResult(value)).toBe(true)
  })

  it.each([
    { title: 'an object shaped like an Ok', value: { ok: true, value: 1 } },
    { title: 'an object shaped like an Err', value: { ok: false, error: 1 } },
    { title: 'the plain form of a Result', value: ok(1).toJSON() },
    { title: 'a promise of a Result', value: Promise.resolve(ok(1)) },
    { title: 'an empty object', value: {} },
    { title: 'an array', value: [] },
    { title: 'a function', value: () => {} },
    { title: 'a string', value: 'ok' },
    { title: 'a number', value: 0 },
    { title: 'a boolean', value: true },
    { title: 'a bigint', value: 1n },
    { title: 'a symbol', value: Symbol('ok') },
    { title: 'null', value: null },
    { title: 'undefined', value: undefined },
  ])('$title is not a Result', ({ value }) => {
    expect(value instanceof Ok).toBe(false)
    expect(value instanceof Err).toBe(false)
    expect(isResult(value)).toBe(false)
  })
})

describe('the plain form', () => {
  it.each([
    { title: 'an Ok', result: ok(1), plain: { ok: true, value: 1 }, json: '{"ok":true,"value":1}' },
    { title: 'an Err', result: err('e'), plain: { ok: false, error: 'e' }, json: '{"ok":false,"error":"e"}' },
  ])(
    '$title shows only its discriminant and payload to toJSON, JSON, spread and for...in',
    ({ result, plain, json }) => {
      const enumerated: string[] = []
      // oxlint-disable-next-line no-restricted-syntax -- inherited keys are the point
      for (const key in result) enumerated.push(key)

      expect(result.toJSON()).toStrictEqual(plain)
      expect(JSON.stringify(result)).toBe(json)
      // oxlint-disable-next-line typescript/no-misused-spread -- what a spread copies is the point
      expect({ ...result }).toStrictEqual(plain)
      expect(enumerated).toStrictEqual(Object.keys(plain))
    },
  )
})

describe('in test frameworks', () => {
  it.each([
    { title: 'another value', actual: ok({ n: 1 }), other: ok({ n: 2 }) },
    { title: 'another error', actual: err({ n: 1 }), other: err({ n: 2 }) },
    { title: 'the other side with the same payload', actual: ok(1), other: err(1) },
  ])('toEqual tells a Result from $title', ({ actual, other }) => {
    expect(actual).not.toEqual(other)
  })

  it('toStrictEqual matches equal results, and tells a Result from its plain form', () => {
    expect(ok({ n: 1 })).toStrictEqual(ok({ n: 1 }))
    expect(err({ n: 1 })).toStrictEqual(err({ n: 1 }))
    expect(ok(1)).not.toStrictEqual({ ok: true, value: 1 })
  })

  it.each([
    { title: 'an Ok', result: ok(41), shown: /ok: true, value: 41/ },
    { title: 'an Err', result: err('boom'), shown: /ok: false, error: 'boom'/ },
  ])('the message of a failing assertion shows the payload of $title', ({ result, shown }) => {
    const failure = thrownBy(() => expect(result).toBe(42))

    expect(failure.message).toMatch(shown)
  })
})
