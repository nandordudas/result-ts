import { describe, expect, expectTypeOf, it, vi } from 'vitest'

import type { Err, Ok, Result } from './mini.ts'
import {
  all,
  andThen,
  err,
  fromAsync,
  gen,
  genAsync,
  map,
  mapErr,
  matchTag,
  ok,
  tryCatch,
  unwrapOr,
  use,
} from './mini.ts'
import * as full from './result.ts'

const good = ok(2) as Result<number, 'bad'>
const bad = err('bad') as Result<number, 'bad'>
const boom = (): never => {
  throw new Error('boom')
}

describe('a result', () => {
  it('is a plain object that structuredClone keeps', () => {
    expect([ok(), ok(1), err('e')]).toStrictEqual([
      { ok: true, value: undefined },
      { ok: true, value: 1 },
      { ok: false, error: 'e' },
    ])
    expect(structuredClone(good)).toStrictEqual(good)
  })

  it('becomes a result of the full package with fromJSON', () => {
    const r = full.fromJSON(good)
    expectTypeOf(r).toEqualTypeOf<full.Result<number, 'bad'>>()
    expect(r).toStrictEqual(full.ok(2))
  })
})

describe.each([
  { name: 'map', run: (r: Result<number, 'bad'>) => map(r, n => n + 1), onOk: ok(3), onErr: bad },
  { name: 'mapErr', run: (r: Result<number, 'bad'>) => mapErr(r, e => `${e}!`), onOk: good, onErr: err('bad!') },
  { name: 'andThen', run: (r: Result<number, 'bad'>) => andThen(r, n => err(n)), onOk: err(2), onErr: bad },
  { name: 'unwrapOr', run: (r: Result<number, 'bad'>) => unwrapOr(r, 0), onOk: 2, onErr: 0 },
  { name: 'all', run: (r: Result<number, 'bad'>) => all([ok('a'), r, r]), onOk: ok(['a', 2, 2]), onErr: bad },
  {
    name: 'gen',
    run: (r: Result<number, 'bad'>) =>
      gen(function* () {
        return ok((yield* use(r)) + 1)
      }),
    onOk: ok(3),
    onErr: bad,
  },
])('$name', ({ run, onOk, onErr }) => {
  it('handles an Ok and an Err', () => {
    expect([run(good), run(bad)]).toStrictEqual([onOk, onErr])
  })

  it('takes results of the full package too', () => {
    expect(run(full.ok(2))).toEqual(onOk)
    expect(run(full.err('bad'))).toEqual(onErr)
  })
})

describe('tryCatch and fromAsync', () => {
  it('turn what is thrown into an Err', async () => {
    expect([tryCatch(() => 1, String), tryCatch(boom, String)]).toStrictEqual([ok(1), err('Error: boom')])
    expect(await fromAsync(async () => 1, String)).toStrictEqual(ok(1))
    expect(await fromAsync(boom, String)).toStrictEqual(err('Error: boom'))
  })
})

describe('matchTag', () => {
  type Failure = { type: 'NotFound'; id: number } | { type: 'Invalid' }
  const status = (e: Failure) => matchTag(e, { NotFound: e => e.id, Invalid: () => 'invalid' as const })

  it('calls the handler of the tag', () => {
    expectTypeOf(status).returns.toEqualTypeOf<number | 'invalid'>()
    expect([status({ type: 'NotFound', id: 7 }), status({ type: 'Invalid' })]).toStrictEqual([7, 'invalid'])
  })

  it('throws for a tag without its own handler', () => {
    const cause = { type: 'constructor' }
    expect(() => status(cause as never)).toThrow(new TypeError('result-ts:matchTag', { cause }))
  })
})

describe('gen and genAsync', () => {
  it('stop at the first Err, after the cleanup', async () => {
    const steps: string[] = []
    const r = await genAsync(async function* () {
      try {
        const n = yield* use(good)
        yield* use(await fromAsync(boom, () => 'late' as const))
        return ok(n)
      } finally {
        steps.push('cleanup')
      }
    })
    expectTypeOf(r).toEqualTypeOf<Result<number, 'bad' | 'late'>>()
    expect([r, steps]).toStrictEqual([err('late'), ['cleanup']])
    expect(
      await genAsync(async function* () {
        return ok(yield* use(good))
      }),
    ).toStrictEqual(good)
  })

  it('throw when a finally block yields an Err, and still run the cleanup around it', async () => {
    const cleanup = vi.fn<() => void>()
    // With `swallow`, the body catches the defect and goes on: `gen` has to throw it itself.
    const body = (swallow: boolean) =>
      function* (): Generator<Err<string>, Ok<number>> {
        try {
          try {
            yield* use(err('first'))
          } finally {
            yield* use(err('second'))
          }
        } catch (defect) {
          if (!swallow) throw defect
        } finally {
          cleanup()
        }
        return ok(1)
      }
    const defect = new Error('result-ts:gen', { cause: 'first' })
    for (const swallow of [true, false]) {
      expect(() => gen(body(swallow))).toThrow(defect)
      await expect(
        genAsync(async function* () {
          return yield* body(swallow)()
        }),
      ).rejects.toThrow(defect)
    }
    expect(cleanup).toHaveBeenCalledTimes(4)
  })
})

describe('the types', () => {
  it('union the errors, keep tuples and narrow on ok', () => {
    expectTypeOf(andThen(good, n => (n ? ok('x') : err(404)))).toEqualTypeOf<Result<string, 'bad' | 404>>()
    expectTypeOf(all([ok('a'), good])).toEqualTypeOf<Result<[string, number], 'bad'>>()
    expect(good.ok && good.value).toBe(2)
  })
})
