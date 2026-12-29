# Troubleshooting

Find the message or the symptom, apply the fix, and run the typecheck again. With explanations: https://result-ts.dev/guide/troubleshooting

## Compile errors

| Error                                                 | Cause                                                        | Fix                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| TS2322 at `return r`, after `if (!r.ok)`              | `r` still has the old success type                           | `return err(r.error)`                                                                          |
| TS2322 / TS2345 in a callback of `andThen` / `orElse` | the first branch sets the error type, the second has another | annotate it: `(n): Result<number, Invalid> => …`; `gen` and `ResultPromise` collect all errors |
| TS2322, a `type` that is `string` and not the literal | the error was built in a variable before `err(…)`            | build it inside `err({ type: 'X' })`, or annotate the variable                                 |
| TS2769 at `matchTag`, `Property 'X' is missing`       | the error can be an `X`                                      | add the handler                                                                                |
| TS2769 at `matchTag`, `'X' does not exist in type`    | the error can never be an `X` (since 1.8)                    | delete the handler, or correct its spelling                                                    |
| TS2683, `this` implicitly has type `any`              | a `function*` has its own `this`                             | `Result.gen(this, function* () {…})` (since 1.9); before that, `const self = this`             |
| TS2684, the `this` context of type `void`             | a wrapped method is called without its object                | wrap an arrow: `Result.wrapAsync((sql: string) => client.query(sql))`                          |
| TS2775, assertions require every name to be declared  | `assertOk` is called through an untyped object               | import it and call it by name                                                                  |
| `catchTag` / `Result.all` rejects a union of Results  | a function without a return type, on a version before 1.10   | annotate the function, or upgrade                                                              |

## At run time

| Symptom                                             | Cause                                                        | Fix                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `Ok(Promise { … })`, an unhandled rejection         | an async function in a sync helper                           | `fromAsync`, `wrapAsync`, `ResultPromise.from(r).map(async …)`                       |
| a message that is a key, such as `result-ts:unwrap` | the library threw it: the key names the call                 | read `cause`, it holds the payload. Readable texts: [api.md](api.md), Error messages |
| `result-ts:unwrap` in the log of a database driver  | `rollbackOnErr` is rolling back                              | nothing to fix: the Err is returned                                                  |
| `result-ts:gen`                                     | `yield*` on an Err inside `finally`                          | clean up with `using`                                                                |
| `result-ts:fromJSON`                                | the value is not a serialized Result                         | check `Result.isJSON(x)` first                                                       |
| the writes stay although an Err was returned        | a plain transaction callback, or a synchronous SQLite driver | [recipes.md](recipes.md), Database transactions                                      |
| `Result.all` gives an array of unions, not a tuple  | `Promise.all` is written inside the call                     | name it first: `const rs = await Promise.all([…]); Result.all(rs)`                   |
| `instanceof UnwrapError` is `false`                 | two copies of the package                                    | check `error.name === 'UnwrapError'`                                                 |
