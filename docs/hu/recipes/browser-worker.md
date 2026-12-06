# Web Workerek

Vidd le a nehéz munkát (képátméretezés, feldolgozás, kriptográfia) a fő szálról, és tartsd meg a típusos hibákat. A worker Resultot ad vissza; a kliens Resultot kap vissza, az időtúllépéseket és a takarítást pedig a kliens kezeli.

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
      Closed: () => {},
    }),
})
```

```ts
// image.worker.ts
import { serve } from './rpc'

serve(globalThis, async (request: ResizeRequest) => resize(request)) // returns a Result
```

## Kiemelések

- Bármivel működik, aminek Worker üzenet-API-ja van: `Worker`, `MessagePort` (iframe-ek, `MessageChannel`), a worker saját globális hatóköre (`globalThis`).
- A resultok `toJSON()`-ként lépik át a határt, és valódi `Ok` / `Err` példányként érkeznek vissza, `Result.isJSON`-nal validálva.
- Minden hívásnak van időkorlátja; a kliens `using`-ja leállítja a workert, és a függő hívásokat `{ type: 'Closed' }` hibával zárja.

## Forrás

Valódi `MessageChannel`-en tesztelve az [`examples/browser/rpc.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/browser/rpc.test.ts) fájlban:

<<< @/../examples/browser/rpc.ts

Node.js `worker_threads`-hez lásd a [Worker threadek](./workers) receptet.
