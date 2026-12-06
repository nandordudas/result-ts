# Worker threadek

Resultok egy szálhatáron át. Az osztálypéldányok nem élik túl a structured clone-t, ezért a worker `toJSON()`-t küld, a kliens pedig `Result.isJSON`-nal validál a `Result.fromJSON` előtt.

<ArchifyDiagram name="worker" title="Results across a worker thread" :height="680" />

## Kiemelések

- A `Promise.withResolvers` minden kérés `resolve`-ját az azonosítója alatt tartja; az üzenetfigyelő később teljesíti.
- Egy hibás válaszból `{ type: 'Protocol' }` lesz összeomlás helyett.
- Egy workerhiba minden függő hívást `WorkerFailed`-del zár; a kliens felszabadítása (`await using`) `WorkerClosed`-dal - egyetlen promise sem marad lógva.
- Ugyanez a minta működik a böngészők `postMessage`-ével (Web Workerek, iframe-ek, `BroadcastChannel`).

## Forrás

::: code-group

<<< @/../examples/worker.ts [worker.ts (kliens)]

<<< @/../examples/worker.thread.ts [worker.thread.ts]

:::

Tesztelve az [`examples/worker.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/worker.test.ts) fájlban, az összeomlási és felszabadítási utakkal együtt.
