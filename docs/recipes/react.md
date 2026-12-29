---
description: 'A React hook that loads an AsyncResult and aborts the previous request when its inputs change.'
---

# React

A hook that loads an `AsyncResult` for the current inputs. When the inputs change (or the component unmounts), the previous request is **aborted** through its `AbortSignal`, so a slow old response can never overwrite newer state.

<DocsVideo name="react-race" title="Without an abort, the slow first answer wins. With one, it never arrives." />

<<< @/../examples/react/useAsyncResult.ts

## In a component

<<< @/../examples/react/UserCard.tsx

`match` returns JSX for each case; `matchTag` makes the error UI exhaustive.

A `load` that **rejects** has a bug: expected failures are an `Err`. The hook rethrows it while rendering, so put the component inside an error boundary. Without the rethrow it would show "Loading…" forever.

::: tip With data-fetching libraries
TanStack Query and SWR expect a rejecting promise for errors. Keep Results in your service layer and convert at the edge: `queryFn: () => fetchUser(id).then(r => r.unwrap())` or, to keep typed errors in the query data, return the Result itself and `match` on `data`.
:::

## Source

Tested with Testing Library in happy-dom in [`examples/react/react.test.tsx`](https://github.com/nandordudas/result-ts/blob/main/examples/react/react.test.tsx), including request abortion on prop change.
