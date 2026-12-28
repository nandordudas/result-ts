---
description: 'Benchmarks and bundle sizes of result-ts, and what a bundler keeps.'
---

# Performance

For the trade-off in a realistic handler, see [Cost vs. benefit](./cost-benefit).

Measured with `pnpm bench` (vitest bench, on the built package) on Node 26, Apple Silicon. Absolute numbers vary by machine; the ratios are what matter.

## Expected failures: return, don't throw

| Operation                     | ops/s       | Note                   |
| ----------------------------- | ----------- | ---------------------- |
| `return err({ type })`        | ~38 000 000 | **~40× faster**        |
| `throw new Error()` + `catch` | ~880 000    | captures a stack trace |

| Error payload      | ops/s       | Note                        |
| ------------------ | ----------- | --------------------------- |
| `err({ type })`    | ~37 000 000 | **~30× faster**             |
| `err(new Error())` | ~1 200 000  | stack trace on construction |

Both gaps are asserted in the benchmark suite (at least 5×), so `pnpm bench` fails if either shrinks. Benchmarks run locally, not in CI: timings on shared runners are too noisy to gate on.

## Composition overhead

| Style                                   | ops/s       |
| --------------------------------------- | ----------- |
| manual `if (!r.ok) return err(r.error)` | ~37 000 000 |
| `andThen` chain                         | ~37 000 000 |
| `Result.gen`                            | ~3 700 000  |

`Result.gen` pays for generator objects: ~10× slower than `andThen`, still millions of calls per second. Use it for clarity; switch hot loops to `andThen` or manual checks.

## Narrowing

`r.ok` and `r.isOk()` are the fastest checks; `instanceof Ok` is ~6× slower because it verifies the cross-copy brand.

## Size

| File                             | gzip    |
| -------------------------------- | ------- |
| `dist/result.js` (ESM, readable) | 2.40 kB |
| `dist/result.min.js`             | 1.73 kB |

A size budget in CI fails the build if either grows past its limit.

### What a bundler keeps

The package is one ESM file with `sideEffects: false`, and every helper is also a standalone export, so a bundler keeps only what you import. `Ok` and `Err` are always included (methods cannot be dropped individually). Measured with esbuild, minified + gzip:

<ChartImage name="sizes" :height="234" alt="Bundle size by import: ok and err 0.7 kB, with gen 0.8 kB, ok and ResultPromise 0.9 kB, the whole Result namespace 1.4 kB." />

| Import                                 | gzip   |
| -------------------------------------- | ------ |
| `{ ok, err }`                          | 0.7 kB |
| `{ ok, err, gen }`                     | 0.8 kB |
| `{ ok, ResultPromise }`                | 0.9 kB |
| `{ ok, Result }` (the whole namespace) | 1.4 kB |

Import `gen`, `all`, `fromAsync` … directly instead of through `Result.` when bundle size matters. One file is also the fastest to load without a bundler: one request, about 0.5 ms to import in Node.
