import * as lib from '@nandordudas/result-ts'
import type { Result as R } from '@nandordudas/result-ts'
// Performance tests: `pnpm bench`.
// Assertions only where the gap is large and stable across machines (expected failures:
// Err vs throw). The rest report numbers to watch for regressions without asserting on noise.
import { expect, test } from 'vitest'

// Bind once: ESM live bindings are getters under vitest's module runner, and reading them
// inside hot loops measures the getter instead of the library.
const { Ok, Result, err, ok } = lib
/** Shorthand for the library type. */
type Result<T, E> = R<T, E>

const options = { time: 300 }
/** The input was not a number. */
type ParseError = { type: 'NaN'; raw: string }

// ---------- failure path: the main performance argument for Result ----------

/** Parses with an exception on failure. */
const parseThrowing = (raw: string): number => {
  const n = Number(raw)
  if (Number.isNaN(n)) throw new Error(`NaN: ${raw}`)
  return n
}

/** Parses with an Err on failure. */
const parseResult = (raw: string): Result<number, ParseError> => {
  const n = Number(raw)
  return Number.isNaN(n) ? err({ type: 'NaN', raw }) : ok(n)
}

test('expected failure: returning err() beats throw/catch', async ({ bench }) => {
  const result = await bench.compare(
    bench('throw + catch Error', () => {
      try {
        parseThrowing('x')
      } catch {
        // handled
      }
    }),
    bench('return err({ type })', () => {
      const r = parseResult('x')
      if (!r.ok) return r.error.type
      return undefined
    }),
    options,
  )
  // Throwing captures a stack trace; returning allocates two small objects.
  // delta 0.8 = at least 5× faster (measured ~35× on Node 26 / Apple Silicon).
  expect(result.get('return err({ type })')).toBeFasterThan(result.get('throw + catch Error'), { delta: 0.8 })
})

test('error payload: plain tagged object vs Error instance', async ({ bench }) => {
  const result = await bench.compare(
    bench('err(new Error())', () => err(new Error('NaN'))),
    bench('err({ type })', () => err({ type: 'NaN' })),
    options,
  )
  // `new Error` captures a stack trace on construction, even when never thrown.
  expect(result.get('err({ type })')).toBeFasterThan(result.get('err(new Error())'), { delta: 0.8 })
})

// ---------- success path overhead (report only) ----------

test('success path: plain code vs Result chain', async ({ bench }) => {
  await bench.compare(
    bench('plain', () => {
      const n = Number('21')
      return Number.isNaN(n) ? undefined : n * 2 + 1
    }),
    bench('ok().map().map()', () =>
      parseResult('21')
        .map(n => n * 2)
        .map(n => n + 1)),
    bench('andThen chain', () => parseResult('21').andThen(n => ok(n * 2 + 1))),
    options,
  )
})

test('composition style: manual checks vs andThen vs Result.gen', async ({ bench }) => {
  await bench.compare(
    bench('manual if (!r.ok)', () => {
      const a = parseResult('1')
      if (!a.ok) return a
      const b = parseResult('2')
      if (!b.ok) return b
      return ok(a.value + b.value)
    }),
    bench('andThen', () => parseResult('1').andThen(a => parseResult('2').map(b => a + b))),
    bench('Result.gen', () =>
      Result.gen(function* () {
        const a = yield* parseResult('1')
        const b = yield* parseResult('2')
        return ok(a + b)
      })),
    options,
  )
})

test('narrowing: r.ok vs r.isOk() vs instanceof (brand check)', async ({ bench }) => {
  const values: Result<number, string>[] = Array.from({ length: 64 }, (_, i) => (i % 3 ? ok(i) : err('e')))
  await bench.compare(
    bench('.ok', () => values.filter(r => r.ok).length),
    bench('.isOk()', () => values.filter(r => r.isOk()).length),
    bench('instanceof Ok', () => values.filter(r => r instanceof Ok).length),
    options,
  )
})

test('collections: Result.all vs manual loop (1 000 items)', async ({ bench }) => {
  const results = Array.from({ length: 1_000 }, (_, i) => ok(i))
  await bench.compare(
    bench('manual loop', () => {
      const out: number[] = []
      for (const r of results) {
        if (!r.ok) return r
        out.push(r.value)
      }
      return ok(out)
    }),
    bench('Result.all', () => Result.all(results)),
    options,
  )
})
