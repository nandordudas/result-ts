// Laws every Result must satisfy, checked on generated values instead of hand-picked examples.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import type { Result } from './result.ts'
import { all, err, fromJSON, ok } from './result.ts'

const value = fc.anything()
const result: fc.Arbitrary<Result<unknown, unknown>> = fc.oneof(value.map(ok), value.map(err))
// Pure functions from a value to a Result: decided by the value, so they are deterministic.
const toResult = fc.func(result)

const same = (a: Result<unknown, unknown>, b: Result<unknown, unknown>): void => {
  expect(a.toJSON()).toEqual(b.toJSON())
}

describe('monad laws', () => {
  it('left identity: ok(x).andThen(f) equals f(x)', () => {
    fc.assert(fc.property(value, toResult, (x, f) => same(ok(x).andThen(f), f(x))))
  })

  it('right identity: r.andThen(ok) equals r', () => {
    fc.assert(fc.property(result, r => same(r.andThen(ok), r)))
  })

  it('associativity: andThen chains group either way', () => {
    fc.assert(
      fc.property(result, toResult, toResult, (r, f, g) =>
        same(
          r.andThen(f).andThen(g),
          r.andThen(x => f(x).andThen(g)),
        ),
      ),
    )
  })
})

describe('functor laws', () => {
  it('identity: map(x => x) changes nothing', () => {
    fc.assert(
      fc.property(result, r =>
        same(
          r.map(x => x),
          r,
        ),
      ),
    )
  })

  it('composition: map(f).map(g) equals map(x => g(f(x)))', () => {
    fc.assert(
      fc.property(result, fc.func(value), fc.func(value), (r, f, g) =>
        same(
          r.map(f).map(g),
          r.map(x => g(f(x))),
        ),
      ),
    )
  })

  it('mapErr is map on the error side', () => {
    fc.assert(fc.property(result, fc.func(value), (r, f) => same(r.mapErr(f), r.ok ? r : err(f(r.error)))))
  })
})

describe('consistency', () => {
  it('toJSON / fromJSON round-trips', () => {
    fc.assert(fc.property(result, r => same(fromJSON(r.toJSON()), r)))
  })

  it('JSON text round-trips every JSON payload, and undefined', () => {
    const payload = fc.option(
      fc.json().map((text): unknown => JSON.parse(text)),
      { nil: undefined },
    )
    fc.assert(
      fc.property(fc.oneof(payload.map(ok), payload.map(err)), r => same(fromJSON(JSON.parse(JSON.stringify(r))), r)),
    )
  })

  it('match picks exactly one branch, unwrapOr agrees with ok', () => {
    fc.assert(
      fc.property(result, value, (r, fallback) => {
        expect(r.match({ ok: () => 'ok', err: () => 'err' })).toBe(r.ok ? 'ok' : 'err')
        expect(r.unwrapOr(fallback)).toBe(r.ok ? r.value : fallback)
      }),
    )
  })

  it('all returns the first Err or every value in order', () => {
    fc.assert(
      fc.property(fc.array(result), rs => {
        const firstErr = rs.find(r => !r.ok)
        same(all(rs), firstErr ?? ok(rs.map(r => r.unwrap())))
      }),
    )
  })
})
