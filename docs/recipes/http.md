---
description: 'A fetch wrapper with a tagged error for every failure mode, and a retry that repeats only what is transient.'
---

# HTTP client

A `fetch` wrapper where every failure mode is a tagged error in the signature: network, timeout, caller abort, HTTP status, invalid JSON, and decoding. A generic `withRetry` retries only what is transient.

<ArchifyDiagram name="http" title="HTTP client: every failure is a tagged Err" :height="640" />

## Highlights

- One `AbortSignal.timeout` deadline covers headers **and** body; `AbortSignal.any` links the caller's signal. The rejection mapper tells `Timeout`, `Aborted` and `Network` apart by checking which signal fired.
- A non-2xx response cancels its body (frees the connection) and becomes `HttpStatus`.
- `decodeUser` turns `unknown` JSON into a typed `User` with `Result.all` over a record.
- `getUser` chains decoding onto the request with `ResultPromise.from`, without an `await` per step.
- `withRetry` is generic over the error type; the policy (`isTransient`) is a plain predicate over the tagged union.
- The wait between attempts doubles up to `maxDelayMs`. An abort of `signal` ends it at once, and you get the last error instead of another attempt.

## Source

The complete example, tested against a local HTTP server in [`examples/http.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/http.test.ts):

<<< @/../examples/http.ts
