---
description: 'Run heavy work in a Web Worker and get typed errors back, with timeouts and cleanup.'
---

# Web Workers

Move heavy work (image resizing, parsing, crypto) off the main thread and keep typed errors. The worker returns a Result; the client gets a Result back, with timeouts and cleanup handled.

```ts
// main thread
const worker = new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' })
using images = new RpcClient<ResizeRequest, Blob, ResizeError>(worker, { timeoutMs: 5_000 })

const thumb = await images.call({ file, width: 320 })
thumb.match({
  ok: blob => (preview.src = URL.createObjectURL(blob)),
  err: e =>
    Result.matchTag(e, {
      UnsupportedFormat: e => toast(`Cannot read ${e.mime}`),
      Timeout: () => toast('That took too long'),
      Protocol: () => report('worker protocol mismatch'),
      Crashed: () => toast('Something went wrong'),
      Closed: () => {},
    }),
})
```

```ts
// image.worker.ts
import { serve } from './rpc'

serve(globalThis, async (request: ResizeRequest) => resize(request)) // returns a Result
```

## Highlights

- Works with anything that has the Worker message API: `Worker`, `MessagePort` (iframes, `MessageChannel`), the worker's own global scope (`globalThis`).
- Results cross the boundary as `toJSON()` and come back as real `Ok` / `Err` instances, validated with `Result.isJSON`.
- A handler that **throws** has a bug. The client gets `{ type: 'Crashed' }` at once instead of waiting for the timeout, and the exception is rethrown in the worker, where error reporting sees it.
- Each call has a timeout; `using` the client terminates the worker and fails pending and later calls with `{ type: 'Closed' }`.

## Source

Tested over a real `MessageChannel` in [`examples/browser/rpc.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/browser/rpc.test.ts):

<<< @/../examples/browser/rpc.ts

For Node.js `worker_threads`, see [Worker threads](./workers).
