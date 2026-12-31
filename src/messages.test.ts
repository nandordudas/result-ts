// The texts of the errors this library throws: keys by default, opt-in texts through setMessages,
// and the /messages entry with the English texts and defineMessages.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { raise, thrownBy } from '../test/throwing.ts'
import type { Messages } from './messages.ts'
import * as english from './messages.ts'
import { defineMessages } from './messages.ts'
import {
  assertErr,
  assertOk,
  err,
  fromJSON,
  gen,
  genAsync,
  matchTag,
  ok,
  rollbackOnErr,
  setMessages,
  tryCatch,
  UnwrapError,
} from './result.ts'

afterEach(() => {
  setMessages({})
})

const untagged = { type: 'Nope' }
const malformed = { ok: 'yes' }
const unprintable: object = Object.create(null)

const errors = {
  unwrap: { trigger: () => err('x').unwrap(), type: UnwrapError, cause: 'x', text: 'Called unwrap on Err' },
  unwrapErr: { trigger: () => ok(1).unwrapErr(), type: UnwrapError, cause: 1, text: 'Called unwrapErr on Ok' },
  assertOk: { trigger: () => assertOk(err('x')), type: UnwrapError, cause: 'x', text: 'Expected Ok, got Err' },
  assertErr: { trigger: () => assertErr(ok(1)), type: UnwrapError, cause: 1, text: 'Expected Err, got Ok' },
  matchTag: {
    trigger: () => matchTag(untagged as never, {}),
    type: TypeError,
    cause: untagged,
    text: 'matchTag: no handler for "Nope"',
  },
  fromJSON: {
    trigger: () => fromJSON(malformed as never),
    type: TypeError,
    cause: malformed,
    text: 'Result.fromJSON: expected { ok: true, value } or { ok: false, error }',
  },
  gen: {
    trigger: () =>
      gen(function* () {
        try {
          return ok(yield* err('x'))
        } finally {
          yield* err('again')
        }
      }),
    type: Error,
    cause: 'x',
    text: 'Result.gen: yield* on an Err inside a finally block; the rest of that block was skipped',
  },
  rollbackOnErr: {
    trigger: () => rollbackOnErr(async () => 'x', raise(new Error('not called'))),
    type: Error,
    cause: 'x',
    text: 'Result.rollbackOnErr: run resolved before its callback finished; return the promise of the transaction',
  },
  nonError: {
    // Not thrown but returned by tryCatch: thrown here to fit the table.
    trigger: () => raise(tryCatch(raise(unprintable)).unwrapErr())(),
    type: Error,
    cause: unprintable,
    text: 'Non-Error value thrown',
  },
} satisfies Record<
  keyof Messages,
  { trigger: () => unknown; type: new (message: string) => Error; cause: unknown; text: string }
>

const cases = Object.entries(errors).map(([key, row]) => ({ key, ...row }))

/** What `trigger` throws, or what its promise rejects with. */
const failureOf = async (trigger: () => unknown): Promise<Error> => {
  const outcome = await Promise.allSettled([(async () => trigger())()])
  return thrownBy(() => {
    if (outcome[0].status === 'rejected') throw outcome[0].reason
  })
}

describe('the message of an error', () => {
  it.for(cases)('is the key result-ts:$key while no text is set', async ({ key, trigger, type, cause }) => {
    const error = await failureOf(trigger)

    expect(error.constructor).toBe(type)
    expect(error.message).toBe(`result-ts:${key}`)
    expect(error.cause).toBe(cause)
  })

  it.for(cases)('is the English $key text once the /messages module is set', async ({ trigger, type, cause, text }) => {
    setMessages(english)
    const error = await failureOf(trigger)

    expect(error.constructor).toBe(type)
    expect(error.message).toBe(text)
    expect(error.cause).toBe(cause)
  })

  it('uses the gen key and text for genAsync too', async () => {
    const run = () =>
      genAsync(async function* () {
        try {
          return ok(yield* err('x'))
        } finally {
          yield* err('again')
        }
      })

    await expect(run()).rejects.toThrow(new Error('result-ts:gen', { cause: 'x' }))
    setMessages(english)
    await expect(run()).rejects.toThrow(new Error(errors.gen.text, { cause: 'x' }))
  })

  it.each([
    { call: 'expect', run: () => err('x').expect('mine'), message: 'mine', cause: 'x' },
    { call: 'assertOk', run: () => assertOk(err('x'), 'mine'), message: 'mine', cause: 'x' },
    { call: 'assertErr', run: () => assertErr(ok(1), 'mine'), message: 'mine', cause: 1 },
    { call: 'assertOk, even an empty one', run: () => assertOk(err('x'), ''), message: '', cause: 'x' },
    { call: 'assertErr, even an empty one', run: () => assertErr(ok(1), ''), message: '', cause: 1 },
  ])('is the one given to $call, when texts are set too', ({ run, message, cause }) => {
    setMessages(english)
    const error = thrownBy(run)

    expect(error).toBeInstanceOf(UnwrapError)
    expect(error.message).toBe(message)
    expect(error.cause).toBe(cause)
  })
})

describe('setMessages', () => {
  it('replaces the whole set on each call, and a key left out shows its key', () => {
    setMessages({ unwrap: 'first' })
    setMessages({ unwrapErr: 'second' })

    expect(thrownBy(errors.unwrap.trigger).message).toBe('result-ts:unwrap')
    expect(thrownBy(errors.unwrapErr.trigger).message).toBe('second')
  })

  it('goes back to the keys when given an empty object', () => {
    setMessages(english)
    setMessages({})

    expect(thrownBy(errors.unwrap.trigger).message).toBe('result-ts:unwrap')
  })

  it('copies the texts, so later changes to the object have no effect', () => {
    const texts = { unwrap: 'first' }
    setMessages(texts)
    texts.unwrap = 'second'

    expect(thrownBy(errors.unwrap.trigger).message).toBe('first')
  })

  it('calls a text function when the error is thrown and not before, so the language can change', () => {
    let language = 'en'
    const text = vi.fn(() => `failed (${language})`)
    setMessages({ unwrap: text })

    expect(thrownBy(errors.unwrap.trigger).message).toBe('failed (en)')
    language = 'hu'
    expect(thrownBy(errors.unwrap.trigger).message).toBe('failed (hu)')
    expect(text).toHaveBeenCalledTimes(2)
  })

  it.each([
    { name: 'unwrap on an Ok', run: () => ok(1).unwrap() },
    { name: 'unwrapErr on an Err', run: () => err('x').unwrapErr() },
    { name: 'a passing assertOk', run: () => assertOk(ok(1)) },
    { name: 'a passing assertErr', run: () => assertErr(err('x')) },
    { name: 'matchTag with a handler', run: () => matchTag({ type: 'A' as const }, { A: () => 1 }) },
    { name: 'fromJSON of a well-formed input', run: () => fromJSON({ ok: true, value: 1 }) },
    {
      name: 'gen stopped by an Err',
      run: () =>
        gen(function* () {
          return ok(yield* err('x'))
        }),
    },
    {
      name: 'genAsync stopped by an Err',
      run: () =>
        genAsync(async function* () {
          return ok(yield* err('x'))
        }),
    },
    { name: 'tryCatch of a thrown string', run: () => tryCatch(raise('x')) },
    { name: 'setMessages and defineMessages', run: () => undefined },
  ])('calls no text function when nothing needs a text: $name', async ({ run }) => {
    const text = vi.fn((): string => {
      throw new Error('a text was asked for')
    })
    const texts = Object.fromEntries(Object.keys(errors).map(key => [key, text])) as unknown as Messages
    setMessages(defineMessages(texts))

    await Promise.resolve(run())

    expect(text).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'an empty string', text: '' },
    { name: 'a function returning an empty string', text: () => '' },
    { name: 'a function returning undefined', text: () => undefined as unknown as string },
  ])('shows the key for $name', ({ text }) => {
    setMessages({ unwrap: text })

    expect(thrownBy(errors.unwrap.trigger).message).toBe('result-ts:unwrap')
  })
})

describe('a text function that throws', () => {
  const down = raise(new Error('i18n down'))

  it('leaves the class and the cause of the error alone', () => {
    setMessages({ unwrap: down })

    expect(() => err('real').unwrap()).toThrow(new UnwrapError('result-ts:unwrap', { cause: 'real' }))
  })

  it('does not stop rollbackOnErr from returning the Err', async () => {
    setMessages({ unwrap: down })

    expect(
      await rollbackOnErr(
        callback => callback(undefined),
        () => err('OutOfStock'),
      ),
    ).toStrictEqual(err('OutOfStock'))
  })

  it('does not make the default mapper throw', () => {
    setMessages({ nonError: down })

    const { message, cause } = tryCatch(raise(unprintable)).unwrapErr()
    expect(message).toBe('result-ts:nonError')
    expect(cause).toBe(unprintable)
  })
})

it.each([
  { name: 'a symbol', value: Symbol('x') },
  { name: 'an object without a prototype', value: Object.create(null) },
])('shows the key when a text function returns $name, which cannot become a string', ({ value }) => {
  setMessages({ unwrap: () => value as never })

  expect(() => err('real').unwrap()).toThrow(new UnwrapError('result-ts:unwrap', { cause: 'real' }))
})

describe('the matchTag text', () => {
  const unhandled = (tag: PropertyKey) => () => matchTag({ type: tag } as never, {})

  it.each([
    { name: 'a plain tag', tag: 'Nope', quoted: '"Nope"' },
    { name: 'a newline, which cannot forge a log line', tag: 'a\nERROR b', quoted: String.raw`"a\nERROR b"` },
    { name: 'a quote', tag: 'say "hi"', quoted: String.raw`"say \"hi\""` },
    { name: 'a symbol', tag: Symbol('s'), quoted: '"Symbol(s)"' },
    { name: 'the placeholder of a string text', tag: '{tag}', quoted: '"{tag}"' },
  ])('passes a function the quoted and escaped tag: $name', ({ tag, quoted }) => {
    const text = vi.fn((received: string) => `unhandled ${received}`)
    setMessages({ matchTag: text })

    expect(thrownBy(unhandled(tag)).message).toBe(`unhandled ${quoted}`)
    expect(text).toHaveBeenCalledExactlyOnceWith(quoted)
  })

  it('puts the quoted tag, as it is, in place of every {tag} in a string', () => {
    setMessages({ matchTag: '{tag} is unhandled: {tag}' })

    expect(thrownBy(unhandled('$&\n')).message).toBe(String.raw`"$&\n" is unhandled: "$&\n"`)
  })

  it('is the only one where {tag} means something: any other text shows it as it is', () => {
    setMessages({ unwrap: 'no {tag} here' })

    expect(thrownBy(errors.unwrap.trigger).message).toBe('no {tag} here')
  })
})

describe('defineMessages', () => {
  const functions: Messages = {
    unwrap: () => 'a',
    unwrapErr: () => 'b',
    assertOk: () => 'c',
    assertErr: () => 'd',
    matchTag: tag => `e ${tag}`,
    fromJSON: () => 'f',
    gen: () => 'g',
    rollbackOnErr: () => 'r',
    nonError: () => 'h',
  }
  const refusal = (keys: string) => new TypeError(`defineMessages: no text for ${keys}`)

  it.each([
    { name: 'the /messages module', texts: english },
    { name: 'a function for every key', texts: functions },
  ])('returns the very object it was given: $name', ({ texts }) => {
    expect(defineMessages(texts)).toBe(texts)
  })

  it.each([
    { name: 'empty', value: '' },
    { name: 'undefined', value: undefined },
    { name: 'null', value: null },
    { name: 'a number', value: 42 },
    { name: 'an object', value: {} },
  ])('throws a TypeError for a text that is $name', ({ value }) => {
    const texts = { ...functions, gen: value } as Messages

    expect(() => defineMessages(texts)).toThrow(refusal('gen'))
  })

  it('names every key without a text, always in the same order', () => {
    const all = 'unwrap, unwrapErr, assertOk, assertErr, matchTag, fromJSON, gen, rollbackOnErr, nonError'

    expect(() => defineMessages({} as Messages)).toThrow(refusal(all))
    expect(() => defineMessages({ nonError: '', matchTag: 'm', gen: 'g', unwrap: 'u' } as never)).toThrow(
      refusal('unwrapErr, assertOk, assertErr, fromJSON, rollbackOnErr, nonError'),
    )
  })

  it('counts an inherited text as missing, since setMessages would not copy it', () => {
    const { unwrap, ...own } = functions
    const texts: Messages = Object.assign(Object.create({ unwrap }), own)

    expect(() => defineMessages(texts)).toThrow(refusal('unwrap'))
  })
})
