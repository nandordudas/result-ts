# Performance

For the trade-off in a realistic handler, see [Cost vs. benefit](./cost-benefit).

Measured with `pnpm bench` (vitest bench) on Node 26, Apple Silicon. Absolute numbers vary by machine; the ratios are what matter.

## Expected failures: return, don't throw

| Operation                     | ops/s       |                        |
| ----------------------------- | ----------- | ---------------------- |
| `return err({ type })`        | ~38 000 000 | **~40× faster**        |
| `throw new Error()` + `catch` | ~900 000    | captures a stack trace |

| Error payload      | ops/s       |                             |
| ------------------ | ----------- | --------------------------- |
| `err({ type })`    | ~38 000 000 | **~30× faster**             |
| `err(new Error())` | ~1 200 000  | stack trace on construction |

These two gaps are asserted in the benchmark suite (at least 5×), so a regression fails CI's bench run.

## Composition overhead

| Style                                   | ops/s       |
| --------------------------------------- | ----------- |
| manual `if (!r.ok) return err(r.error)` | ~37 000 000 |
| `andThen` chain                         | ~36 000 000 |
| `Result.gen`                            | ~3 700 000  |

`Result.gen` pays for generator objects: ~10× slower than `andThen`, still millions of calls per second. Use it for clarity; switch hot loops to `andThen` or manual checks.

## Narrowing

`r.ok` and `r.isOk()` are the fastest checks; `instanceof Ok` is ~1.6× slower because it verifies the cross-copy brand.

## Size

| File                             | gzip   |
| -------------------------------- | ------ |
| `dist/result.js` (ESM, readable) | 1.9 kB |
| `dist/result.min.js`             | 1.4 kB |

A size budget in CI fails the build if either grows past its limit.
