---
description: 'Benchmarks and bundle sizes of result-ts, and what a bundler keeps.'
---

# Performance

For the trade-off in a realistic handler, see [Cost vs. benefit](./cost-benefit).

Measured with `pnpm bench` (vitest bench, on the built package) on Node 26, Apple Silicon. Every sample runs 1 000 calls, so the figures are the cost of the call and not of the benchmark. Absolute numbers vary by machine; the ratios are what matter.

## Expected failures: return, don't throw

| Operation                     | Time per call | Note                   |
| ----------------------------- | ------------- | ---------------------- |
| `return err({ type })`        | 16 ns         | **~75× faster**        |
| `throw new Error()` + `catch` | 1 200 ns      | captures a stack trace |

| Error payload      | Time per call | Note                        |
| ------------------ | ------------- | --------------------------- |
| `err({ type })`    | 8 ns          | **over 100× faster**        |
| `err(new Error())` | 930 ns        | stack trace on construction |

Both gaps are asserted in the benchmark suite (at least 5×), so `pnpm bench` fails if either shrinks. Benchmarks run locally, not in CI: timings on shared runners are too noisy to gate on.

## Success path

| Style                 | Time per call |
| --------------------- | ------------- |
| plain code            | 5 ns          |
| `r.andThen(f)`        | 8 ns          |
| `ok(x).map(f).map(g)` | 9 ns          |

A chain costs a few nanoseconds: one small object per step.

## Composition overhead

Two steps that can fail, then a sum:

| Style                                   | Time per call |
| --------------------------------------- | ------------- |
| manual `if (!r.ok) return err(r.error)` | 12 ns         |
| `andThen` chain                         | 14 ns         |
| `Result.gen`, body declared once        | 44 ns         |
| `Result.gen`, body written inline       | 330 ns        |

`Result.gen` is ~20× slower than `andThen`, still millions of calls per second. Most of that is not the library: JavaScript creates a new generator function each time it reaches an inline `function*`, and engines do that slowly. In a hot path declare the body once and pass its input as the first argument (since 1.9), which makes it ~7× faster:

```ts
function* sum(this: string) {
  const a = yield* parse(this)
  const b = yield* parse(this)
  return ok(a + b)
}

const total = (raw: string) => Result.gen(raw, sum)
```

Use `Result.gen` for clarity; switch the hottest loops to `andThen` or manual checks.

## Narrowing

`r.ok` and `r.isOk()` are the fastest checks; `instanceof Ok` is ~7× slower because it verifies the cross-copy brand.

## Size

| File                                           | gzip    |
| ---------------------------------------------- | ------- |
| `dist/result.js` (ESM, readable)               | 2.43 kB |
| `dist/result.min.js`                           | 1.76 kB |
| `dist/mini.js` ([mini](/guide/mini), readable) | 0.60 kB |

A size budget in CI fails the build if one of them grows past its limit.

### What a bundler keeps

The package is one ESM file with `sideEffects: false`, and every helper is also a standalone export, so a bundler keeps only what you import. `Ok` and `Err` are always included (methods cannot be dropped individually). Measured with esbuild, minified + gzip:

<ChartImage name="sizes" :height="234" alt="Bundle size by import: ok and err 0.7 kB, with gen 0.8 kB, ok and ResultPromise 0.9 kB, the whole Result namespace 1.5 kB." />

| Import                                 | gzip   |
| -------------------------------------- | ------ |
| `{ ok, err }`                          | 0.7 kB |
| `{ ok, err, gen }`                     | 0.8 kB |
| `{ ok, ResultPromise }`                | 0.9 kB |
| `{ ok, Result }` (the whole namespace) | 1.5 kB |

Import `gen`, `all`, `fromAsync` … directly instead of through `Result.` when bundle size matters. One file is also the fastest to load without a bundler: one request, about 0.5 ms to import in Node.

[The mini entry](/guide/mini) goes further: its results have no methods, so `{ ok, err }` is 0.1 kB and everything 0.5 kB.
