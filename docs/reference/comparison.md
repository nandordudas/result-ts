---
description: 'result-ts next to neverthrow, typescript-result and Effect: how each one works, and when to choose one of them instead.'
---

# Comparison

These libraries share one idea: a failure belongs in the return type. They differ in the code you write around it. The facts about the other libraries come from their documentation as of December 2026, linked in each section. If one is out of date, please [open an issue](https://github.com/nandordudas/result-ts/issues).

| Aspect                 | result-ts                                      | neverthrow                      | typescript-result                               | Effect                              |
| ---------------------- | ---------------------------------------------- | ------------------------------- | ----------------------------------------------- | ----------------------------------- |
| What it is             | a `Result` type with helpers                   | a `Result` type with helpers    | a `Result` type with helpers                    | a framework with its own runtime    |
| Async                  | `Promise<Result>`, or `ResultPromise` to chain | `ResultAsync`                   | `AsyncResult`                                   | the same `Effect` type as sync code |
| Generators             | `Result.gen`, `Result.genAsync`                | `safeTry`                       | `Result.gen`                                    | `Effect.gen`                        |
| Handling each error    | `matchTag`, `catchTag` on plain tagged objects | `mapErr`, on errors of any type | `match().when(ErrorClass, …).run()`, exhaustive | `catchTag`, `catchTags`             |
| Wrapping throwing code | `Result.try`, `fromAsync`, `wrap`              | `ResultAsync.fromPromise`       | `Result.try`, `Result.wrap`, `mapCatching`      | `Effect.tryPromise`                 |

## neverthrow

[neverthrow](https://github.com/supermacro/neverthrow#readme) has separate classes for sync and async results. A `ResultAsync` works with `yield*` without an `await`.

**Choose it when** you want a built-in helper that reports every error of a list: [`combineWithAllErrors`](https://github.com/supermacro/neverthrow#readme) returns all of them, while `Result.all` stops at the first. In result-ts that is [one line of your own](/guide/collections#collecting-every-error).

## typescript-result

[typescript-result](https://github.com/everweij/typescript-result#readme) is the closest relative. Its documentation recommends `Error` subclasses with a [`type` field](https://github.com/everweij/typescript-result/blob/master/docs/a-note-on-errors.md), and [`match()`](https://github.com/everweij/typescript-result/blob/master/docs/handling-errors.md) selects them by class.

**Choose it when**

- you prefer error classes, with a stack trace each, to [plain objects](/guide/creating#no-stack-trace);
- you want one function for sync and async: its `Result.gen` takes [both kinds of generator](https://github.com/everweij/typescript-result/blob/master/docs/chaining-vs-generator-syntax.md), and its [`Result.all`](https://github.com/everweij/typescript-result/blob/master/docs/combining-multiple-results.md) also accepts plain values, promises and functions.

## Effect

[Effect](https://effect.website) goes much further: an `Effect` describes a program, and a runtime executes it, for example with `Effect.runPromise`. It draws the same line as result-ts between [expected errors and defects](https://github.com/effect-ts/website/blob/main/apps/web/src/content/docs/v4/error-management/two-error-types.mdx), and its tagged errors inspired `catchTag`.

**Choose it when** you want to build the whole application on one system that also covers dependency injection, [retry schedules](https://github.com/effect-ts/website/blob/main/apps/web/src/content/docs/v4/scheduling/cookbook.mdx) and [scoped resources](https://github.com/effect-ts/website/blob/main/apps/web/src/content/docs/v4/resource-management/scope.mdx). It is a way to write programs, not a return type that you add to one function.

## When result-ts fits

- You want typed failures in ordinary `async` / `await` code, one function at a time.
- Your errors are [plain tagged objects](/guide/tagged-errors) that survive JSON and workers.
- You clean up with the language itself: `using` and `await using` work inside [`Result.gen`](/guide/resources).
- You want a [small file](./performance#size) without dependencies.

Not sure you need a library at all? See [when not to use it](./cost-benefit#when-not-to-use-it).
