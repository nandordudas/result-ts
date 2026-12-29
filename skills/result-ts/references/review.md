# Reviewing code that uses result-ts

The compiler already checks missing handlers and wrong types. Hunt for what **compiles and still loses a failure**.

## Steps

1. **Inventory.** The scope is the diff, or the files you were given. List every line in it that creates, wraps, passes on or handles a Result, and every `throw` and `catch`. In more than one file, search instead of skimming:

   ```sh
   rg -n 'Result|\b(ok|err|gen|genAsync|fromAsync|wrap|wrapAsync|tryCatch|all|catchTag|fromJSON)\(|unwrap|assertOk|\bcatch\b|\bthrow\b' <changed files>
   ```

   Then list each **call** of a function that returns a Result: a dropped one matches none of these words.

2. **Take each entry through both tables.** Follow a wrapped call into its callee: only there you see what it can throw. If you cannot read the callee, write the open question down for the report.
3. **Confirm** a finding before you report it: name the input or event that triggers it, and what the caller then sees.
4. **Report** as below.

Done when every entry of the inventory is a finding or is cleared.

## Loses a failure

| Smell                                                               | What happens                              | Fix                                                                                                                           |
| ------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `await save()` on its own line, `forEach(x => save(x))`             | the Err is dropped                        | `yield* await save()`, return it, or `match` on it. After a commit, log it: returning it invites a retry of work that is done |
| `Result.try(async …)`, `Result.wrap(asyncFn)`, `r.map(async …)`     | `Ok(Promise)`; a rejection escapes        | `fromAsync`, `wrapAsync`, `ResultPromise.from(r)`                                                                             |
| a mapper that turns every cause into one variant                    | a bug is reported as an expected failure  | name the known causes, `throw` the rest                                                                                       |
| `unwrapOr(…)` or `catchTag` with a silent fallback                  | an outage looks like an empty list        | recover only the variant the fallback is meant for                                                                            |
| `switch (e.type)` with a `default`                                  | a new variant lands there unnoticed       | `matchTag`                                                                                                                    |
| `yield*` inside `finally`                                           | `gen` throws, or the outcome is replaced  | `using`, or `stack.defer`                                                                                                     |
| `@wrap` on a method                                                 | the Err is lost behind `void` / `unknown` | a field: `save = Result.wrap(…)`                                                                                              |
| an Err returned from a transaction callback without `rollbackOnErr` | the transaction **commits**               | `Result.rollbackOnErr` (since 1.6)                                                                                            |

## Says the wrong thing

| Smell                                             | What happens                                     | Fix                                                      |
| ------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| `throw` on a failure the caller could act on      | it is missing from the signature                 | a variant and `err(…)`                                   |
| `err(…)` for a broken invariant                   | every caller handles a case that cannot happen   | `throw`                                                  |
| `err(new Error(…))`, `err('text')`                | no tag to match on; an `Error` is `{}` in JSON   | a tagged object                                          |
| an internal error, or its `cause`, in a response  | table names and row data reach the client        | `mapErr` to a public shape, log the original             |
| `unwrap` / `expect` outside tests                 | an expected failure becomes a crash              | handle it, or say in a comment which invariant proves it |
| `try` / `catch` around code that returns a Result | the `catch` sees only defects, and hides them    | delete it                                                |
| an exported function without a return type        | a new failure changes the contract unseen        | `Result<T, E>` / `AsyncResult<T, E>`                     |
| `Result.fromJSON` on an unchecked value           | a `TypeError`, or a payload nobody has validated | `Result.isJSON` first, then validate the fields          |

## Report

Most severe first: a lost failure, then a leak, then a misleading type. Leave out style, and anything outside the scope.

```md
| #   | Where          | What goes wrong                                           | Fix                       |
| --- | -------------- | --------------------------------------------------------- | ------------------------- |
| 1   | src/cart.ts:41 | `await save(cart)` drops the Err: a full disk answers 200 | `yield* await save(cart)` |

Checked: 9 lines in 3 files, 8 cleared.
Open: does `payments.charge` reject on a decline? Its source is not here.
```

With nothing to report, say so and give the `Checked` line.
