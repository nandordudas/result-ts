---
description: 'What each version of result-ts added, fixed and changed, and what to check when you upgrade.'
---

# Release history

What each version changed for users of the library. The full notes, documentation changes included, are on [GitHub Releases](https://github.com/nandordudas/result-ts/releases); what a major, minor and patch may change is in [Compatibility](./compatibility#versioning).

```sh
npm ls @nandordudas/result-ts # the version you have
npm install @nandordudas/result-ts@latest
```

## At a glance

| Added                                                                                                                   | Since |
| ----------------------------------------------------------------------------------------------------------------------- | ----- |
| [`@nandordudas/result-ts/mini`](/guide/mini): plain results with standalone functions                                   | 1.11  |
| [Unions of results](./api#unions) in `catchTag`, `all`, `fromJSON`, `assertOk` and `assertErr`                          | 1.10  |
| [`gen(this, body)`](/guide/generators#this), also for `genAsync`                                                        | 1.9   |
| [`ResultPromise.expect`](./api#resultpromise)                                                                           | 1.8   |
| [`rollbackOnErr`](./api#rollbackonerr)                                                                                  | 1.6   |
| [`defineMessages`](/guide/messages#translate), texts as functions                                                       | 1.5   |
| [`TagHandlers`](./types#taghandlers), [`WithoutTag`](./types#tagof-bytag), [`AnyResult`](./types#anyresult), `TaggedBy` | 1.5   |
| [`setMessages`](/guide/messages), `Messages`, the `@nandordudas/result-ts/messages` entry                               | 1.4   |
| Literal types kept by error mappers (`mapErr`, `Result.try`, `fromAsync`, `wrap`, `wrapAsync`)                          | 1.4   |
| [`ResultPromise`](/guide/async)                                                                                         | 1.2   |
| [`taggedBy`](/guide/tagged-errors#taggedby)                                                                             | 1.2   |
| Standalone `gen`, `genAsync`, `all`, `tryCatch`, `fromAsync`, `wrap`, `wrapAsync`, `isResult`, `fromJSON`               | 1.2   |
| [Agent skill](/guide/agent-skill) in the npm package                                                                    | 1.1   |
| Everything else in the [API](./api)                                                                                     | 1.0   |

## 1.11

New:

- [`@nandordudas/result-ts/mini`](/guide/mini), an entry for results as plain objects. Its helpers are functions instead of methods, so a bundler keeps only those you import: `{ ok, err }` is 0.1 kB instead of 0.7 kB. Its results survive `structuredClone` and JSON, and `fromJSON` turns them into full ones.

The main entry has not changed, and it stays the one to use by default.

## 1.10

New:

- `catchTag`, `assertOk`, `assertErr`, `Result.all` with an iterable and `Result.fromJSON` accept a [union of results](./api#unions), the inferred type of a function that returns `ok(…)` and `err(…)` in different branches.
- `Result.all` takes a record whose type is an interface.

Fixed:

- `Result.all` accepts an optional key that is present but `undefined`, and keeps it. It threw a `TypeError`.
- `Result.try` and `fromAsync` keep errors made the ES5 way, such as `Object.create(Error.prototype)`, on runtimes with `Error.isError` too. They were wrapped in a new `Error` there. A thrown value that cannot even be inspected (a revoked proxy) becomes an `Err` instead of an exception.
- `Result` and `AsyncResult` of two installed copies of the package are compatible types, for example when a library of yours brings its own. A `ResultPromise` of another copy still is not: annotate it as `AsyncResult`.
- `isTagged(error, tag)` with a `tag` that is one of several no longer rules the others out when it returns `false`. The compiler took an error for impossible that could still be there.
- A function that wraps `Result.gen` or `genAsync` generically infers the common form, `gen(body)`.
- `ResultPromise.expect` settles as fast as `unwrap` again. In 1.9.6 it settled slightly later.
- `instanceof Ok`, `instanceof Err` and `Result.is` are faster.

Documentation: [`rollbackOnErr`](./api#rollbackonerr) needs a driver that awaits its callback, so it does not work with the synchronous transactions of SQLite drivers.

When you upgrade: code that relied on the `false` branch of `isTagged` with such a tag may stop compiling. Check one tag at a time, or use [`matchTag`](/guide/tagged-errors#matchtag).

1.10.1 changes no code of the library. The comments that the editor shows explain more and have more examples. The agent skill has a guide for reviews and one for compile errors, and no longer recommends a mapper that turns every thrown value into the same error. New in the documentation: [methods that return a Result](/guide/interop#wrap-method), and an experimental recipe for [decorators](/recipes/decorators).

1.10.2 changes no code of the library. The documentation has a [blog](/blog/) with a [feed](https://result-ts.dev/feed.xml): its articles tell the stories behind the recipes. Short videos show how results move, for example in [Transforming](/guide/transforming) and [Resource cleanup](/guide/resources).

1.10.3 fixes two rare cases in which an error got lost:

- A [text function](/guide/messages) that throws no longer hides the error it should describe. The `UnwrapError` and its `cause` were lost, and [`rollbackOnErr`](./api#rollbackonerr) and `Result.try` threw instead of returning the `Err`. The error now shows its key, as it does when the function returns nothing.
- [`rollbackOnErr`](./api#rollbackonerr) with a driver that retries: the call could return `Ok` for a transaction that failed, when the driver gave up with the error of an earlier attempt, or the `Err` of an earlier attempt while the last one was still running. It now rejects in both cases.

Visitors of the documentation can choose its effects and fonts, in the menu of the version.

1.10.4 fixes a rest of the first case: a [text function](/guide/messages) that returns what cannot become a string, such as a symbol, no longer replaces the `UnwrapError` with a `TypeError`. The error shows its key. The types forbid such a function, so only code without types could be affected.

## 1.9

New:

- `Result.gen(this, function* () {…})` and `Result.genAsync(this, async function* () {…})` set the [`this` of the body](/guide/generators#this) and infer its type. No annotation and no `.bind(this)`; the old form still works.

Fixed:

- `wrap` and `wrapAsync` keep a declared `this` in the type of the wrapped function. Calling it without one compiled, and the `TypeError` came back as an `Err`.

When you upgrade: code that calls such a wrapped function on its own stops compiling (TS2684). It never worked; [call it on its object](/guide/troubleshooting#ts2684).

1.9.1 changes no code: the documentation moved to [result-ts.dev](https://result-ts.dev), and the README and the agent skill link there.

1.9.2 changes no code either: pages of the documentation change with an animation and load less.

1.9.3 changes no code of the library: the migration sample of the agent skill no longer reports a lost connection as a missing cart, and the documentation is easier to read and to use with a keyboard.

1.9.4 changes no code: the code on the documentation site has the Vitesse colors and plainer glyphs.

1.9.5 changes no code: the tabs of code examples on the documentation site have icons, and a new page lists what the project is [built with](./built-with).

1.9.6 changes no behavior you are likely to notice: the editor shows since which version an export exists (`@since`), and `ResultPromise.expect` settles slightly later (undone in 1.10).

## 1.8

New:

- `ResultPromise` has [`expect(message)`](./api#resultpromise), like `Result`: it rejects with your own message on an `Err`.
- `matchTag`, also the one of `taggedBy`, no longer compiles with a handler for a tag the error cannot have, such as one left over from a removed variant.

When you upgrade:

- Code with such a dead handler stops compiling. Delete the handler: it could never run. A table declared before the call may still have more handlers than the error needs.
- A `matchTag` compile error now starts with "No overload matches this call" (TS2769). [Its last lines](/guide/troubleshooting#ts2769) name the handler.

## 1.7

New:

- `rollbackOnErr` rejects with `result-ts:rollbackOnErr` when `run` resolves before its callback has finished. It used to resolve to `undefined`. A translation made with `defineMessages` needs a text for this key.

Fixed:

- `catchTag` with a tag typed as a union, such as `'A' | 'B'`, or as `string`, also keeps an error whose own `type` is that same type. It was removed from the error type, though it can still occur.
- A `matchTag` text that is a function is shown as it returns it, also when the tag contains `{tag}`.

## 1.6

New:

- [`rollbackOnErr`](./api#rollbackonerr) runs a database transaction that commits on `Ok` and rolls back on `Err`, with any driver that awaits its callback and rolls back when it throws.

## 1.5

Changed:

- The errors the library throws show a key, such as `result-ts:unwrap`, instead of an English text. The texts are opt-in, so nobody loads what they do not read: see [Error messages](/guide/messages).
- `setMessages` reaches every copy of the package on the page or in the process, not only the one it is imported from.

New:

- `defineMessages` checks that a set of texts is complete, when you compile and when it is loaded.
- A text can be a function that runs when the error is thrown, and `{tag}` stands for the tag in a `matchTag` string.
- The types `TagHandlers`, `WithoutTag`, `AnyResult` and `TaggedBy`.
- More errors say in `cause` what they are about: the input that `Result.fromJSON` rejected, the tagged error that has no `matchTag` handler, and the error that ended a body whose `finally` block uses `yield*` on another `Err`.

Fixes:

- A `yield*` on an `Err` inside `finally` no longer cancels the cleanup around it: the other `finally` blocks and `using` declarations run before `Result.gen` or `Result.genAsync` throws.
- `Result.all([ok(1), err('a')])` infers `Result<[number, never], 'a'>`. It used to infer `Result<[number, unknown], unknown>`.
- `catchTag` with a tag of type `'A' | 'B'` handles only one of the two at runtime, so both now stay in the error type. It used to remove both.
- The type of `Result.all({ … })` leaves out symbol keys, as the value always did.
- A project that emits declarations can export what `taggedBy(…)` returns. TypeScript reported TS4023.

When you upgrade:

- To keep the English texts, call `setMessages(await import('@nandordudas/result-ts/messages'))` when your application starts. Check tests and log filters that look for a text such as `Called unwrap on Err`.
- A text you leave out of `setMessages` shows its key, not the English text. [Spread the English ones](/guide/messages#own) to keep them.
- A complete set typed as `Messages` needs one more text, `nonError`.
- A text in `Messages` can now be a string or a function, so code that reads `messages.unwrap` as a string or calls `messages.matchTag` no longer compiles. The `/messages` module also exports `defineMessages`, which is not a text.
- `catchTag` can leave more in the error type than before, so code may stop compiling: with a tag such as `'A' | 'B'`, both errors stay. In a generic function, write the error type with [`WithoutTag`](./types#tagof-bytag), not `Exclude<…>`.

## 1.4

### 1.4.3

Fixes:

- `ok()` survives JSON. `JSON.stringify` drops `undefined`, so `{ "ok": true }` arrived and `Result.fromJSON` threw. `Result.isJSON` and `Result.fromJSON` now accept a lone `{ ok: true }` or `{ ok: false }`.
- `expect(result).toEqual(err(…))` works in Jest and Vitest instead of always throwing, and a failing assertion in Vitest or Chai prints the result.
- `thunks.map(Result.try)` no longer takes the array index for an error mapper. The same goes for `fromAsync`, `wrap` and `wrapAsync`.
- `matchTag`, `catchTag` and `isTagged` accept an error type with several tags, such as `{ type: 'Network' | 'Timeout'; url: string }`. Its handlers received `never`.

When you upgrade:

- `Result.all(result)` is now a compile error. It always returned an empty array; write `Result.all([result])`.
- If you relied on `Result.isJSON({ ok: true })` being `false`, check for `value` yourself.

### 1.4.0

- New: `setMessages` replaces the texts of the errors the library throws.
- New: error mappers keep literal types, as `err` does.

When you upgrade: an error returned by a mapper without a type annotation is now narrower and `readonly`. If that no longer fits a type of yours, annotate the mapper's return type:

```ts
r.mapErr((cause): LoadError => ({ type: 'Unavailable', cause }))
```

## 1.3

### 1.3.1

- `ResultPromise`'s `inspect` and `inspectErr` wait for an async callback, and its rejection rejects the chain. It used to go unhandled.
- `ResultPromise`'s `unwrapOr` and `unwrapOrElse` have the right type for an async fallback.
- `Result.isJSON` ignores an inherited `ok`.

### 1.3.0

- Safer with untrusted input: `matchTag`, `Result.isJSON` and `Result.all` on a record read own properties only.
- `wrap` and `wrapAsync` forward `this`.
- The default error mapper never throws, whatever was thrown.
- A result that passes through a method unchanged is returned as is, not copied.

## 1.2

- New: `ResultPromise`, `taggedBy`, and a standalone export for every member of `Result`, so bundlers drop what you do not use.

## 1.1

- New: the agent skill ships in the npm package.

## 1.0

- First stable release, for Node 22 and later and ES2022 browsers.
