---
description: 'Results as plain objects with standalone functions: the /mini entry of result-ts, what it leaves out, and when it is worth it.'
---

# The mini entry

**Since 1.11.** `@nandordudas/result-ts/mini` has the same idea in a smaller form: a result is a plain object, and `map`, `andThen` and the others are functions instead of methods. A bundler keeps only the functions you import.

<<< @/snippets/mini.ts#use

## Which one to use

**Use the main entry unless you have a reason not to.** It has more features and reads better in chains, and `{ ok, err }` is only 0.7 kB.

Choose mini when:

- **results travel**: they survive `structuredClone`, `postMessage` and JSON as they are, without `toJSON` and `fromJSON`. The payload still has to be [data that survives](./serialization#sending-errors-to-clients);
- **every byte counts**, as in a widget or a script on someone else's page.

| Import                                 | Main entry | Mini   |
| -------------------------------------- | ---------- | ------ |
| `{ ok, err }`                          | 0.7 kB     | 0.1 kB |
| `{ ok, err, gen }`, in mini with `use` | 0.8 kB     | 0.2 kB |
| everything                             | 1.8 kB     | 0.5 kB |

Measured with esbuild, minified + gzip. An app that already loads the main entry saves nothing with mini: it pays for both.

## Generators

A plain object has no iterator, so `yield*` needs `use`:

<<< @/snippets/mini.ts#gen{2,3}

`genAsync` is the same for async steps: `yield* use(await load(id))`. As in the main entry, exceptions are not caught, and `finally` blocks and `using` run before an Err is returned.

## What is different

| Main entry                                                       | Mini                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------- |
| `r.map(f)`, `r.mapErr(f)`, `r.andThen(f)`                        | `map(r, f)`, `mapErr(r, f)`, `andThen(r, f)`            |
| `r.unwrapOr(x)`                                                  | `unwrapOr(r, x)`                                        |
| `r.match({ ok, err })`, `orElse`, `catchTag`, `inspect`          | `if (r.ok) … else …`                                    |
| `yield* r`                                                       | `yield* use(r)`                                         |
| `tryCatch(f)`, `fromAsync(f)`                                    | the second argument, which makes the error, is required |
| `all` with an iterable or a record                               | `all` with an array or a tuple                          |
| `gen(this, body)`                                                | `const self = this` before the call                     |
| `isResult(x)`, `x instanceof Ok`                                 | none: a plain object has no identity                    |
| `unwrap`, `expect`, `assertOk`, `assertErr`                      | none                                                    |
| `ResultPromise`, `wrap`, `rollbackOnErr`, `taggedBy`, `isTagged` | none                                                    |
| [`setMessages`](./messages)                                      | no effect: mini's own errors always show their key      |

## Together with the main entry

<<< @/snippets/mini.ts#convert

- **Full to mini**: pass it. Every mini function takes a full result. One that passes through unchanged, such as an `Err` in `map`, is still the full one, with its methods, so call `toJSON()` before you send it.
- **Mini to full**: convert it with `fromJSON`. Without that, a mini result does not fit a parameter of the full `Result<T, E>`, and `yield*` does not take it in the full `gen`.
- **Types**: both entries export `Result`, `OkOf` and others under the same names. Mini's `OkOf` and `ErrOf` read both kinds of result; those of the main entry give `never` for a mini one.

::: warning One kind per codebase
Two types called `Result` are easy to mix up. Use one of them inside your application, and convert at the edge.
:::

All functions and types are in the [API reference](/reference/api#mini).
