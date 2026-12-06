# Cost vs. benefit

What does a Result cost at runtime, and what do you get for it? All numbers below are **measured** in this repository (`pnpm bench`, Node 26, Apple Silicon); run them on your hardware for your own figures. Ratios are stable across machines; absolute nanoseconds are not.

## A realistic workload

`bench/realistic.bench.ts` runs an order handler: parse a JSON body, validate three fields, compute a total. 100 requests per iteration; failures are half invalid JSON, half invalid fields.

| Invalid requests | throw / catch | Result `andThen`   | manual `if (!r.ok) return err(r.error)` | `Result.gen`    |
| ---------------- | ------------- | ------------------ | --------------------------------------- | --------------- |
| **0 %**          | 124 ns        | 133 ns (**+7 %**)  | 128 ns (**+3 %**)                       | 411 ns (+231 %) |
| **10 %**         | 255 ns        | 209 ns (**−18 %**) | 208 ns (**−18 %**)                      | 499 ns (+96 %)  |
| **50 %**         | 781 ns        | 520 ns (**−33 %**) | 502 ns (**−36 %**)                      | 813 ns (+4 %)   |

<small>Time per request; lower is better. Percentages relative to throw / catch.</small>

### Reading the table

- **Happy path cost: 4–9 ns per request** with `andThen` or a manual early return - two small object allocations. Against a 124 ns handler that is 3–7 %; against anything doing I/O (a typical database query takes 0.1–1 ms, i.e. 100 000–1 000 000 ns) it is unmeasurable.
- **Break-even is low.** Throwing captures a stack trace (~1 µs). Once a few percent of calls fail, Result is **faster**; at 10 % failures it already wins by 18 %.
- **`Result.gen` costs ~290 ns per call** (generator object + driver). Irrelevant next to I/O, noticeable in tight CPU loops. Use it for readability in services and handlers; use `andThen` / early returns in hot loops.

## Micro benchmarks

| Operation                                               | Throughput                       |
| ------------------------------------------------------- | -------------------------------- |
| `return err({ type })` vs `throw new Error()` + `catch` | **~40× faster**                  |
| `err({ type })` vs `err(new Error())`                   | **~30× faster** (no stack trace) |
| `ok(x).map(f).map(g)` vs plain code                     | ~4 % slower                      |
| `r.ok` vs `instanceof Ok`                               | ~1.6× faster (brand check)       |

The ~30× gap is the stack trace an `Error` captures on construction. Why leaving it out is right for expected failures, and what you lose, is in [Creating results](/guide/creating#no-stack-trace).

See [Performance](./performance) for the raw tables.

## What the cost buys

Performance is the smaller half of the trade. These are failure classes Result turns from **runtime surprises** into **compile-time errors** or guaranteed behavior:

| Problem without Result                                                                      | With result-ts                                                        | Where                                          |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------- |
| A function's failure modes are invisible; callers find them in production                   | The error union is part of the return type                            | [Creating results](/guide/creating)            |
| `catch (e)` receives `unknown`; code guesses with `instanceof` / string checks              | `e` is a typed, tagged union                                          | [Tagged errors](/guide/tagged-errors)          |
| A new failure mode is added; old call sites silently ignore it                              | `matchTag` stops compiling until every handler covers it              | [Tagged errors](/guide/tagged-errors#matchtag) |
| An early `return` / `throw` skips cleanup: leaked connections, open files, unreleased locks | An `Err` closes the generator; `using` / `await using` always dispose | [Resource cleanup](/guide/resources)           |
| A failed step leaves a half-written transaction committed                                   | Any `Err` rolls back before the caller sees it                        | [Drizzle recipe](/recipes/drizzle)             |
| A forgotten `await` turns a rejection into an unhandled rejection                           | `fromAsync` / `wrapAsync` never reject; the failure is a value        | [Wrapping throwing code](/guide/interop)       |
| Errors cross workers / HTTP as `{}` (`JSON.stringify(new Error())`)                         | Tagged errors serialize; `toJSON` / `fromJSON` rebuild results        | [Serialization](/guide/serialization)          |
| Retry logic retries everything, including bugs                                              | Retry policy is a predicate over error **types**                      | [HTTP client](/recipes/http)                   |
| Bugs and expected failures share one `catch`                                                | Defects keep throwing; only expected failures are `Err`               | [Why Result?](/guide/why)                      |

## When not to use it

- **Hot numeric loops** where every nanosecond counts and failure is impossible or a bug.
- **Code that can only fail by bugs**: let it throw.
- **Thin wrappers** that immediately rethrow - convert at the boundary instead of in every layer.
