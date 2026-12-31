// The package as a whole: what its entries export, the Result namespace, and how it behaves
// when loaded: no global changes, several copies side by side, and older runtimes.
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { raise } from '../test/throwing.ts'
import * as messagesEntry from './messages.ts'
import * as miniEntry from './mini.ts'
import * as mainEntry from './result.ts'
import {
  all,
  Err,
  err,
  fromAsync,
  fromJSON,
  gen,
  genAsync,
  isResult,
  isResultJSON,
  isTagged,
  matchTag,
  Ok,
  ok,
  Result,
  rollbackOnErr,
  setMessages,
  tryCatch,
  wrap,
  wrapAsync,
} from './result.ts'

// Hoisted above the imports, so these are the globals from before the library loaded.
const globalsBeforeImport = vi.hoisted(() => Reflect.ownKeys(globalThis))
// Read before any test can call setMessages.
const globalsAfterImport = Reflect.ownKeys(globalThis)

const freshCopy = (): Promise<typeof mainEntry> => {
  vi.resetModules()
  return import('./result.ts')
}

describe('the package entries', () => {
  it.each([
    {
      entry: 'the main entry',
      module: mainEntry,
      names:
        'Err Ok Result ResultPromise UnwrapError all assertErr assertOk err fromAsync fromJSON gen genAsync ' +
        'isResult isResultJSON isTagged matchTag ok rollbackOnErr setMessages taggedBy tryCatch wrap wrapAsync',
    },
    {
      entry: 'the /messages entry',
      module: messagesEntry,
      names: 'assertErr assertOk defineMessages fromJSON gen matchTag nonError rollbackOnErr unwrap unwrapErr',
    },
    {
      entry: 'the /mini entry',
      module: miniEntry,
      names: 'all andThen err fromAsync gen genAsync map mapErr matchTag ok tryCatch unwrapOr use',
    },
  ])('$entry exports exactly its public names', ({ module, names }) => {
    expect(Object.keys(module).toSorted()).toStrictEqual(names.split(' '))
  })

  it('the Result namespace holds the standalone exports and nothing else', () => {
    expect(Result).toStrictEqual({
      ok,
      err,
      is: isResult,
      isJSON: isResultJSON,
      fromJSON,
      isTagged,
      try: tryCatch,
      fromAsync,
      wrap,
      wrapAsync,
      all,
      matchTag,
      gen,
      genAsync,
      rollbackOnErr,
      setMessages,
    })
  })

  it('importing them adds nothing to globalThis', () => {
    expect(globalsAfterImport).toStrictEqual(globalsBeforeImport)
  })
})

describe('a second copy of the library', () => {
  it('has results that instanceof and Result.is accept, in both directions', async () => {
    const copy = await freshCopy()

    expect(copy.Ok).not.toBe(Ok)
    expect(copy.ok(1)).toBeInstanceOf(Ok)
    expect(copy.err('e')).toBeInstanceOf(Err)
    expect(ok(1)).toBeInstanceOf(copy.Ok)
    expect(err('e')).toBeInstanceOf(copy.Err)
    expect(copy.ok(1)).not.toBeInstanceOf(Err)
    expect(Result.is(copy.ok(1))).toBe(true)
    expect(Result.is(copy.err('e'))).toBe(true)
    expect(copy.Result.is(ok(1))).toBe(true)
    expect(copy.Result.is(err('e'))).toBe(true)
  })

  it('has results that gen and all read like their own', async () => {
    const copy = await freshCopy()
    const failure = copy.err('gone')

    const sum = gen(function* () {
      return ok((yield* copy.ok(1)) + (yield* ok(2)))
    })
    const stopped = gen(function* () {
      return ok(yield* failure)
    })

    expect(sum).toStrictEqual(ok(3))
    expect(stopped).toBe(failure)
    expect(all([copy.ok(1), ok(2)])).toStrictEqual(ok([1, 2]))
    expect(all([ok(1), failure])).toBe(failure)
  })

  it('shares the texts: those set before it loaded and those set in either copy later', async () => {
    onTestFinished(() => setMessages({}))
    setMessages({ unwrap: 'set before the copy loaded' })

    const copy = await freshCopy()
    expect(() => copy.err('x').unwrap()).toThrow(/^set before the copy loaded$/)

    copy.setMessages({ unwrap: 'from the copy' })
    expect(() => err('x').unwrap()).toThrow(/^from the copy$/)

    setMessages({ unwrap: 'from the original' })
    expect(() => copy.err('x').unwrap()).toThrow(/^from the original$/)
  })
})

describe('a copy of another 1.x version', () => {
  // Installed versions look for exactly this symbol, so a test must fail when it changes.
  const shared = Symbol.for('result-ts.Result@1')

  it('is recognized by the brand on its results', () => {
    expect({ ok: true, value: 1, [shared]: true }).toBeInstanceOf(Ok)
    expect({ ok: false, error: 'e', [shared]: true }).toBeInstanceOf(Err)
    expect(Reflect.get(ok(1), shared)).toBe(true)
    expect(Reflect.get(err('e'), shared)).toBe(true)
  })

  it('finds the texts on globalThis', () => {
    onTestFinished(() => setMessages({}))
    setMessages({ unwrap: 'shared' })

    expect(Reflect.get(globalThis, shared)).toStrictEqual({ unwrap: 'shared' })
  })
})

describe('a runtime without Error.isError', () => {
  it('still keeps a thrown Error and wraps any other value', async () => {
    const native = Object.getOwnPropertyDescriptor(Error, 'isError')!
    onTestFinished(() => {
      Object.defineProperty(Error, 'isError', native)
    })
    Reflect.deleteProperty(Error, 'isError')
    const copy = await freshCopy()
    const thrown = new TypeError('kept')

    const wrapped = copy.tryCatch(raise('text')).unwrapErr()

    expect(copy.tryCatch(raise(thrown)).unwrapErr()).toBe(thrown)
    expect(wrapped).toStrictEqual(new Error('text', { cause: 'text' }))
    expect(wrapped.cause).toBe('text')
  })
})
