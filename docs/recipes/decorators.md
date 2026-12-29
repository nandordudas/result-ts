---
description: 'Experimental: method decorators that catch, retry and log for methods that return a Result, with their limits.'
---

# Decorators

Decorators put catching, retrying and logging above a method instead of inside it. This recipe has four of them, for methods that return a `Result`.

::: warning Experimental: use at your own risk
Nothing here is part of the package. You copy the code into your project, and it is yours from then on: test it, adapt it, and expect this page to change. The library works the same with or without decorators, and everything they do can be [written without them](#without-decorators).
:::

## What you need

These are **standard** decorators. The `@` syntax has to be compiled, because neither Node nor browsers run it yet.

| Tool                                     | Works                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| TypeScript                               | yes, with a `target` of `es2022` or similar; `esnext` leaves the `@` as is |
| Vite, and Vitest on it                   | since Vite 8.4.6                                                           |
| esbuild                                  | since 0.21                                                                 |
| Node running `.ts` files directly        | no: `SyntaxError`                                                          |
| `experimentalDecorators`, such as NestJS | no: that is an older kind of decorator, and these do not compile with it   |

## Usage

Copy [`decorators.ts`](#source) into your project, and with it `withRetry` and `RetryOptions` from the [HTTP client](./http) recipe, which `retrying` uses. `withRetry` waits with `node:timers/promises`; in a browser, replace that with a `setTimeout` in a promise. Then import what you need:

```ts
import { catching, catchingAsync, retrying, tapErr } from './decorators.ts'
```

<<< @/../examples/decorated.ts#decorated{9,15-17}

Callers see an ordinary method. `load` tries up to three times, logs only the error that is left, and returns it.

| Decorator                 | For methods that return        | What it does                                         |
| ------------------------- | ------------------------------ | ---------------------------------------------------- |
| `catching(onThrow)`       | `Result`                       | turns a throw into an `Err`                          |
| `catchingAsync(onReject)` | `AsyncResult`, `ResultPromise` | turns a throw or a rejection into an `Err`           |
| `retrying(options)`       | `AsyncResult`, `ResultPromise` | calls the method again while `isRetryable` says so   |
| `tapErr(f)`               | all of these                   | calls `f` with each `Err` and the name of the method |

**The method must already return a `Result`.** A decorator cannot change the type of a method, so none of them turns a throwing method into one that returns a `Result`. [A field does that](#throwing-method).

### Order matters

Decorators apply from the bottom up. `catchingAsync` is closest to the method, so `retrying` sees an `Err` and can act on it, and `tapErr` sees only the last one.

- `catchingAsync` **above** `retrying`: a rejection passes the retry by.
- `tapErr` **below** `retrying`: every attempt is logged.

### Name the errors you expect

`catching` and `catchingAsync` see everything the method throws, including bugs. Return an error for what you recognize, and throw the rest again:

<<< @/../examples/decorated.ts#mappers{4,8}

A shortcut such as `@catchingAsync(() => ({ type: 'Unavailable' }))` would turn a `TypeError` from a typo into `Unavailable`, and `retrying` would then repeat it.

## What to watch out for

- **Overloads are checked in part.** The compiler compares the error of a decorator with the last overload only. An overload that declares another error can then return one that is not in its type.
- **Options are fixed when the class is defined.** They cannot read `this` or an argument, so `retrying` cannot take an `AbortSignal` for one call.
- **Retry only what is safe to repeat.** A method that charges a card should not have `retrying`.
- **Annotate the error parameter.** In `isRetryable: (e: NotFound | Unavailable) => …` the type is needed: the options are read before TypeScript knows the method.

## Without decorators

`load` with the same behavior, checked by the same tests. It runs without a compiler step for `@`, works with `experimentalDecorators`, and takes a `signal` for each call:

<<< @/../examples/decorated.ts#plain{10-15}

Prefer this one unless many methods share the same handling.

## A throwing method that should return a Result {#throwing-method}

There is no decorator for this, neither in the library nor in this recipe. The library has the function [`wrap`](/reference/api#result-namespace), and TypeScript accepts it as `@wrap`, but then the method keeps its old type. If that is `void` or `unknown`, callers never learn about the `Err`. Use `wrap` for a field instead:

<<< @/../examples/wrap-decorator.ts{7,15}

More in [Wrapping throwing code](/guide/interop#wrap-method).

## Source

Tested in [`examples/decorators.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/decorators.test.ts). `withRetry` comes from the [HTTP client](./http) recipe.

<<< @/../examples/decorators.ts
