---
description: 'What result-ts:unwrap and the other error keys mean, how to turn on the texts, translate them and check that none is missing.'
---

# Error messages

**Since 1.5.** An error thrown by the library shows a **key** instead of a sentence:

```txt
UnwrapError: result-ts:unwrap
    at Err.unwrap (…)
    at loadUser (…) {
  [cause]: { type: 'NotFound', id: 'u1' }
}
```

The class, the stack trace and `cause` (the unexpected payload) say what happened. The sentence is opt-in, so nobody loads texts they do not use. [Every key](#keys) is listed below.

## Turn on the texts {#english}

Once, when your application starts:

<<< @/snippets/messages.ts#english

The English texts are a module of their own that nothing else loads. To have them in development only, let the bundler remove the line, and the texts with it, from the production build:

```ts
if (import.meta.env.DEV) setMessages(await import('@nandordudas/result-ts/messages')) // Vite
```

An error is thrown at once and cannot wait for its text: until the module has loaded, it shows the key.

## Keys

| Key                       | When                                                                                | `cause`                       | English text                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `result-ts:unwrap`        | `unwrap()` on an `Err`; also thrown inside the driver by `rollbackOnErr`, see below | the error                     | `Called unwrap on Err`                                                                                   |
| `result-ts:unwrapErr`     | `unwrapErr()` on an `Ok`                                                            | the value                     | `Called unwrapErr on Ok`                                                                                 |
| `result-ts:assertOk`      | `assertOk(r)` on an `Err`                                                           | the error                     | `Expected Ok, got Err`                                                                                   |
| `result-ts:assertErr`     | `assertErr(r)` on an `Ok`                                                           | the value                     | `Expected Err, got Ok`                                                                                   |
| `result-ts:matchTag`      | `matchTag` has no handler for the tag                                               | the tagged error              | `matchTag: no handler for "…"`                                                                           |
| `result-ts:fromJSON`      | `Result.fromJSON` got another shape                                                 | the input                     | `Result.fromJSON: expected { ok: true, value } or { ok: false, error }`                                  |
| `result-ts:gen`           | a `finally` block in a `gen` body uses `yield*` on an `Err` while the body closes   | the error that ended the body | `Result.gen: yield* on an Err inside a finally block; the rest of that block was skipped`                |
| `result-ts:rollbackOnErr` | `run` resolved before the callback of `rollbackOnErr` finished                      | what `run` resolved to        | `Result.rollbackOnErr: run resolved before its callback finished; return the promise of the transaction` |
| `result-ts:nonError`      | `Result.try` or `fromAsync` caught a value that is no `Error` and has no text       | the thrown value              | `Non-Error value thrown`                                                                                 |

`rollbackOnErr` throws an `UnwrapError` with the key `result-ts:unwrap` inside the driver to trigger the rollback, and catches it again. It can show up in the driver's logs although nobody called `unwrap()`; `cause` is the error that rolled the transaction back.

A message you pass yourself, to `expect`, `assertOk` or `assertErr`, is shown as it is.

## Write your own {#own}

Set the texts you want:

<<< @/snippets/messages.ts#own

Every call replaces the whole set, so spread the English texts to keep them, and use `setMessages({})` to go back to keys:

<<< @/snippets/messages.ts#extend

## Translate them {#translate}

`defineMessages` takes a text for **every** key, so a translation cannot be incomplete:

<<< @/snippets/messages.hu.ts#hu

<<< @/snippets/messages.ts#hungarian

A missing, misspelled or empty text does not compile. `defineMessages` also checks at runtime, for what the compiler cannot see, such as an empty text in a JSON file:

```ts
defineMessages({ unwrap: 'Unexpected failure', gen: '' }) // [!code error]
// ✗ … is missing the following properties from type 'Messages': unwrapErr, assertOk, …
// TypeError: defineMessages: no text for unwrapErr, assertOk, assertErr, matchTag, fromJSON, gen, rollbackOnErr, nonError
```

JSON has no functions. In a `matchTag` string, `{tag}` stands for the tag, already in quotes:

```json
{ "matchTag": "No handler for {tag}" }
```

```ts
import hungarian from './messages.hu.json' with { type: 'json' }

setMessages(defineMessages(hungarian))
```

### With an i18n library {#i18n}

A text can be a function. It runs when the error is thrown, so it can use the current language. If it returns nothing or throws, the error shows its key, so a broken translation never hides the error it describes. What it threw is dropped:

<<< @/snippets/messages.ts#i18n

The keys have the `namespace:key` form that [i18next](https://www.i18next.com/principles/namespaces) uses. So you can also set nothing and translate where you display or log an error: `t(error.message)`. A server that answers in several languages should do that, because the texts are not per request. A `matchTag` message has no tag then: take it from `error.cause`.

With i18next's defaults, a missing translation shows as `unwrap`, not as the key, and the quoted tag that the function above receives is HTML-escaped: see `appendNamespaceToMissingKey` and `interpolation.escapeValue`.

### Untrusted tags {#untrusted}

With the texts on, a `matchTag` message contains the whole tag, however long it is. If tags can come from unvalidated data, shorten it:

```ts
setMessages({ ...english, matchTag: tag => `matchTag: no handler for ${tag.slice(0, 100)}` })
```

## Where they apply {#scope}

- To every copy of the package on the page or in the process (from 1.5 on), however often it is bundled or installed. Set them in the application, never in a library.
- Not to [the mini entry](./mini): its two errors, `result-ts:matchTag` and `result-ts:gen`, always show their key.
- A worker is a world of its own: call `setMessages` there too.

## Texts for your users {#users}

The errors above report a bug to a developer. What a **user** reads belongs to your own [tagged errors](./tagged-errors), and `TagHandlers<E, string>` is a complete set of texts for them:

<<< @/snippets/messages.ts#users

For several languages, write one such object per language and pass the current one to `matchTag`.
