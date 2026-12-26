---
description: 'Get typed errors from $.ajax with Result.fromAsync, without rewriting a legacy HTTP layer.'
---

# jQuery

jQuery's `$.ajax` returns a jqXHR, which is promise-like. `Result.fromAsync` accepts it directly, so legacy code gets typed errors without rewriting its HTTP layer.

<<< @/../examples/browser/jquery.ts#getJson

- Status `0` (offline, CORS, aborted) → `Network`; a 2xx with an unparsable body → `Parse`; anything else → `Http` with the status.
- No `.fail()` callbacks, no `try` / `catch`: `getJson` never rejects.

## Rendering both outcomes

<<< @/../examples/browser/jquery.ts#render

`match` produces the element; `matchTag` gives every error variant a message. A new variant fails to compile until it gets one.

## Source

Tested in happy-dom with a stubbed `$.ajax` in [`examples/browser/jquery.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/browser/jquery.test.ts):

<<< @/../examples/browser/jquery.ts
