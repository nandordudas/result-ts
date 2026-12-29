---
description: 'Send results across a Node worker thread and rebuild them on the other side.'
---

# Worker threads

Results across a thread boundary. Class instances do not survive structured clone, so the worker sends `toJSON()` and the client validates with `Result.isJSON` before `Result.fromJSON`.

<ArchifyDiagram name="worker" title="Results across a worker thread" :height="680" />

## Highlights

- `Promise.withResolvers` keeps each request's `resolve` under its id; the message listener settles it later.
- A malformed reply becomes `{ type: 'Protocol' }` instead of a crash.
- A worker error fails every pending call with `WorkerFailed`; an exit or disposing the client (`await using`) fails them with `WorkerClosed`, and later calls fail at once - no promise is left hanging.
- The same pattern applies to `postMessage` in browsers (Web Workers, iframes). Give each client a channel of its own: on a `BroadcastChannel`, it would also receive the replies to other clients.

## Source

::: code-group

<<< @/../examples/worker.ts [worker.ts (client)]

<<< @/../examples/worker.thread.ts [worker.thread.ts]

:::

Tested in [`examples/worker.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/worker.test.ts), including the crash and dispose paths.
