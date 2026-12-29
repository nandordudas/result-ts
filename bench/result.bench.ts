import * as lib from '@nandordudas/result-ts'
import type { Result as R } from '@nandordudas/result-ts'
// Performance tests: `pnpm bench`.
// Assertions only where the gap is large and stable across machines (expected failures:
// Err vs throw). The rest report numbers to watch for regressions without asserting on noise.
import { expect, it } from 'vitest'

// Bind once: ESM live bindings are getters under vitest's module runner, and reading them
// inside hot loops measures the getter instead of the library.
const { Ok, Result, err, ok } = lib
/** Shorthand for the library type. */
type Result<T, E> = R<T, E>

const options = { time: 300 }

/**
 * Runs `f` on 1 000 inputs per sample and stores what it returns. One call takes a few nanoseconds, less than calling
 * the benchmark itself, so single calls would all look equally fast. Milliseconds per sample are microseconds per call.
 */
function each<T>(f: (raw: string) => T, input = (i: number) => String(i)): () => T[] {
  const inputs = Array.from({ length: 1_000 }, (_, i) => input(i))
  const out: T[] = Array.from({ length: inputs.length })
  return () => {
    for (let i = 0; i < inputs.length; i++) out[i] = f(inputs[i]!)
    return out
  }
}
/** An input that is not a number. */
const invalid = (i: number) => `x${i}`

/** The input was not a number. */
type ParseError = { type: 'NaN'; raw: string }

// ---------- failure path: the main performance argument for Result ----------

/** Parses with an exception on failure. */
const parseThrowing = (raw: string): number => {
  const n = Number(raw)
  if (!Number.isNaN(n)) return n
  throw new Error(`NaN: ${raw}`)
}

/** Parses with an Err on failure. */
const parseResult = (raw: string): Result<number, ParseError> => {
  const n = Number(raw)
  return Number.isNaN(n) ? err({ type: 'NaN', raw }) : ok(n)
}

it('expected failure: returning err() beats throw/catch', async ({ bench }) => {
  const thrown = each(raw => {
    try {
      return parseThrowing(raw)
    } catch {
      return undefined // handled
    }
  }, invalid)
  const returned = each(raw => {
    const r = parseResult(raw)
    return r.ok ? r.value : undefined
  }, invalid)
  const result = await bench.compare(
    bench('throw + catch Error', thrown),
    bench('return err({ type })', returned),
    options,
  )
  // Throwing captures a stack trace; returning allocates two small objects.
  // delta 0.8 = at least 5× faster (measured ~75× on Node 26 / Apple Silicon).
  expect(result.get('return err({ type })')).toBeFasterThan(result.get('throw + catch Error'), { delta: 0.8 })
})

it('error payload: plain tagged object vs Error instance', async ({ bench }) => {
  const result = await bench.compare(
    bench(
      'err(new Error())',
      each(raw => err(new Error(raw))),
    ),
    bench(
      'err({ type })',
      each(raw => err({ type: 'NaN', raw })),
    ),
    options,
  )
  // `new Error` captures a stack trace on construction, even when never thrown.
  expect(result.get('err({ type })')).toBeFasterThan(result.get('err(new Error())'), { delta: 0.8 })
})

// ---------- success path overhead (report only) ----------

it('success path: plain code vs Result chain', async ({ bench }) => {
  const plain = each(raw => {
    const n = Number(raw)
    return Number.isNaN(n) ? undefined : n * 2 + 1
  })
  const chain = each(raw =>
    parseResult(raw)
      .map(n => n * 2)
      .map(n => n + 1),
  )
  const step = each(raw => parseResult(raw).andThen(n => ok(n * 2 + 1)))
  await bench.compare(bench('plain', plain), bench('ok().map().map()', chain), bench('andThen', step), options)
})

/** The body of the last benchmark below, declared once instead of in every call. */
function* sum(this: string) {
  const a = yield* parseResult(this)
  const b = yield* parseResult(this)
  return ok(a + b)
}

it('composition style: manual checks vs andThen vs Result.gen', async ({ bench }) => {
  const manual = each(raw => {
    const a = parseResult(raw)
    if (!a.ok) return a
    const b = parseResult(raw)
    if (!b.ok) return b
    return ok(a.value + b.value)
  })
  const chained = each(raw => parseResult(raw).andThen(a => parseResult(raw).map(b => a + b)))
  const generated = each(raw =>
    Result.gen(function* () {
      const a = yield* parseResult(raw)
      const b = yield* parseResult(raw)
      return ok(a + b)
    }),
  )
  await bench.compare(
    bench('manual if (!r.ok)', manual),
    bench('andThen', chained),
    bench('Result.gen', generated),
    bench(
      'Result.gen, body declared once',
      each(raw => Result.gen(raw, sum)),
    ),
    options,
  )
})

it('narrowing: r.ok vs r.isOk() vs instanceof (brand check)', async ({ bench }) => {
  const values: Result<number, string>[] = Array.from({ length: 64 }, (_, i) => (i % 3 ? ok(i) : err('e')))
  await bench.compare(
    bench('.ok', () => values.filter(r => r.ok).length),
    bench('.isOk()', () => values.filter(r => r.isOk()).length),
    bench('instanceof Ok', () => values.filter(r => r instanceof Ok).length),
    options,
  )
})

it('collections: Result.all vs manual loop (1 000 items)', async ({ bench }) => {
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
