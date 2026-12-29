---
description: 'fetch can fail in five ways, and its types mention none of them. How the HTTP client recipe gives each one a name, and why retrying is easy after that.'
author: Nandor Dudas
date: '2026-12-29'
cover: /blog/http-client.svg
recipe: http
---

# The five ways a fetch can fail

Most of us have written this function:

```ts
async function getUser(id: number): Promise<User> {
  const res = await fetch(`/users/${id}`)
  return res.json()
}
```

It is short, it passes review, and its type is not true. It promises a `User`. What you can get is:

1. **No answer.** The network is down, and `fetch` rejects with a `TypeError`.
2. **An answer that never comes.** Without a timeout, the request waits as long as the browser or the server lets it.
3. **A request nobody needs any more.** The visitor has left the page, and an abort looks like any other rejection.
4. **An answer that is not a success.** A 404 or a 500 does not reject. It goes straight on to `res.json()`.
5. **A body that is not JSON**, such as the HTML error page of a proxy.

And when the JSON is fine, nothing has checked that it is a `User`.

A `try` / `catch` around the call catches some of these, as one `unknown`. To tell them apart you compare names and messages of errors, at every call. The [HTTP client recipe](/recipes/http) does it once, inside the client.

<DocsVideo name="http-client" title="Five requests fail, each in its own way. The sixth one arrives." />

## Give each failure a name

The recipe starts with a type and not with a request:

<<< @/../examples/http.ts#errors

Each variant carries what its handler needs and nothing more: a timeout knows its limit, a status knows its number. They are plain objects, not `Error` classes, because these failures are [expected](/guide/why). A stack trace would only say that the network was called.

## One function that never rejects

<ArchifyDiagram name="http" title="HTTP client: every failure is a tagged Err" :height="640" />

The top row is the path you hope for. Every step can leave it, and each exit has its own tag. In code:

<<< @/../examples/http.ts#getJson{7,9-12,17,20}

Three details are easy to get wrong:

- **One deadline covers the whole exchange.** `fetch` resolves when the headers arrive, and the body can still hang. The same signal is behind `res.text()`, so a slow body is a `Timeout` too.
- **The signals say what happened, not the error.** An abort and a timeout both arrive as a rejection. `failure` does not read the message: it looks at which signal has fired.
- **A bad status cancels the body.** Nobody will read it, and until it is read or canceled it can hold on to the connection.

`yield*` takes the value out of an `Ok` and ends the function at the first `Err`. The happy path reads from top to bottom, without a `try`.

## Do not trust the JSON

`getJson` returns `unknown` on purpose. The next step turns it into a `User` or names the field that is wrong:

<<< @/../examples/http.ts#getUser

`andThen` runs only after a success, and the two error types add up to `HttpError | DecodeError` by themselves. In a real project a schema library can do the decoding: see [Validation](/recipes/validation).

## Retrying becomes a question about types

Which failures are worth another attempt? With `unknown` that is guesswork. With a union it is one expression:

<<< @/../examples/http.ts#isTransient

A 404 will still be a 404 in a second. A dropped connection may not be. The loop knows nothing about HTTP, it only asks this function:

<<< @/../examples/http.ts#withRetry{4,7}

It waits longer after each failure and gives up at once when the caller aborts. In the end you get the last result, not a new "retry failed" error that hides the reason.

## At the call

<<< @/snippets/blog-http.ts#greet{6,12-17}

There is no default case. Add a variant to `HttpError`, and this stops compiling until somebody decides what the visitor should see.

## What it does not do

- **The timeout is per attempt.** With 5 seconds and three retries, the visitor can wait over 20 seconds. Pass a `signal` with a deadline of its own to limit the whole.
- **It ignores `Retry-After`.** A server that answers 429 may say how long to wait. If yours does, carry the header in the `HttpStatus` variant and use it for the delay.
- **It only reads.** Repeating a `GET` is safe. Repeating a `POST` may charge a card twice, unless the server recognizes the second one.
- **All clients wait equally long.** When many of them fail together, they return together. Add some randomness to the delay if that is your situation.

Is it worth it for one request in a script? Probably not. It pays off when many calls share it, because each of them then handles failures by name and none has to work them out again.

The complete file and its tests against a real local server are in the [HTTP client recipe](/recipes/http).
