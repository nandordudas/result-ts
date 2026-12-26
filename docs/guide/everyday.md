---
description: 'Short, tested examples for everyday cases: query parameters, lookups, saved settings, environment variables, dates and fetch.'
---

# Everyday examples

Small, self-contained cases you meet every week. Each one is a few lines, typechecked and run with the docs.

## A query parameter with a default

<<< @/snippets/everyday.ts#query

A missing parameter is not an error here (it defaults to `1`); garbage is. `unwrapOr` keeps the page rendering either way.

## Finding an item

<<< @/snippets/everyday.ts#find

`Array.find` returns `undefined` and loses the id you looked for. The `Err` keeps it for the message.

## Reading saved settings

<<< @/snippets/everyday.ts#storage

A half-written or hand-edited value in `localStorage` throws in `JSON.parse`. [`tryCatch`](./interop) turns that into an `Err`, and `unwrapOr` falls back to the defaults instead of breaking the page.

## Required environment variables

<<< @/snippets/everyday.ts#env

Check configuration once at startup with [`all`](./collections): the first missing variable is reported by name, before the server takes any traffic.

## Parsing a date

<<< @/snippets/everyday.ts#date

`new Date('nonsense')` does not throw; it returns an `Invalid Date` that spreads silently. Checking it once at the edge makes the failure visible.

## Fetching JSON

<<< @/snippets/everyday.ts#fetch

Three things can go wrong (network, status, body), and each is a variant of `FetchError`. [`ResultPromise`](./async) chains the steps without an `await` each. The [HTTP client recipe](/recipes/http) adds timeouts, decoding and retries.
