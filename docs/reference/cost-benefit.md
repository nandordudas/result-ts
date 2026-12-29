---
description: 'What a Result costs at runtime and what you get for it, measured against throwing code.'
---

# Cost vs. benefit

What does a Result cost at runtime, and what do you get for it? All numbers below are **measured** in this repository (`pnpm bench`, Node 26, Apple Silicon); run them on your hardware for your own figures. Ratios are stable across machines; absolute nanoseconds are not.

## A realistic workload

`bench/realistic.bench.ts` runs an order handler: parse a JSON body, validate three fields, compute a total. 100 requests per iteration; failures are half invalid JSON, half invalid fields.

<ChartImage name="costs" :height="346" alt="Time per request at 0, 10 and 50 % invalid requests: throw / catch takes 125, 255 and 782 ns, Result andThen 130, 206 and 502 ns, Result.gen 406, 490 and 828 ns." />

| Invalid requests | throw / catch | Result `andThen`   | manual `if (!r.ok) return err(r.error)` | `Result.gen`    |
| ---------------- | ------------- | ------------------ | --------------------------------------- | --------------- |
| **0 %**          | 125 ns        | 130 ns (**+4 %**)  | 131 ns (**+4 %**)                       | 406 ns (+224 %) |
| **10 %**         | 255 ns        | 206 ns (**−19 %**) | 211 ns (**−17 %**)                      | 490 ns (+92 %)  |
| **50 %**         | 782 ns        | 502 ns (**−36 %**) | 505 ns (**−35 %**)                      | 828 ns (+6 %)   |

<small>Time per request; lower is better. Median of three runs. Percentages relative to throw / catch.</small>

### Reading the table

- **Happy path cost: a few ns per request** with `andThen` or a manual early return - two small object allocations. Against a ~130 ns handler that is at most a few percent (these runs: +4 %; earlier runs measured up to +7 %); against anything doing I/O (a typical database query takes 0.1–1 ms, i.e. 100 000–1 000 000 ns) it is unmeasurable.
- **Break-even is low.** Throwing captures a stack trace (~1 µs). Once a few percent of calls fail, Result is **faster**; at 10 % failures `andThen` already wins by 19 %.
- **`Result.gen` costs ~280 ns per call** (mostly the new `function*` each call creates; [declaring the body once](./performance#composition-overhead) avoids it). Irrelevant next to I/O, noticeable in tight CPU loops. Use it for readability in services and handlers; use `andThen` / early returns in hot loops.

## Micro benchmarks

| Operation                                               | Throughput                            |
| ------------------------------------------------------- | ------------------------------------- |
| `return err({ type })` vs `throw new Error()` + `catch` | **~75× faster**                       |
| `err({ type })` vs `err(new Error())`                   | **over 100× faster** (no stack trace) |
| `ok(x).map(f).map(g)` vs plain code                     | 4 ns slower                           |
| `r.ok` vs `instanceof Ok`                               | ~7× faster (brand check)              |

The gap of over 100× is the stack trace an `Error` captures on construction. Why leaving it out is right for expected failures, and what you lose, is in [Creating results](/guide/creating#no-stack-trace).

See [Performance](./performance) for the raw tables.

## What the cost buys

Performance is the smaller half of the trade. These are failure classes Result turns from **runtime surprises** into **compile-time errors** or guaranteed behavior:

| Problem without Result                                                                      | With Result                                                           | Where                                          |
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
