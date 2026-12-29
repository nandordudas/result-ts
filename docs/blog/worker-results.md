---
description: 'Send an object to a worker, and its methods are gone when it arrives. How a Result crosses the border, and why no caller may wait forever.'
author: Nandor Dudas
date: '2026-12-29'
cover: /blog/worker-results.svg
recipe: workers
---

# What gets lost between two threads

A worker computes something and sends back a `Result`. The obvious code does not work:

```ts
// in the worker
parentPort.postMessage(ok(120))

// in the main thread
worker.on('message', result => {
  result.map(n => n * 2) // [!code error]
  // ✗ TypeError: result.map is not a function
})
```

`postMessage` copies its argument with the _structured clone_ algorithm. It copies data: objects, arrays, maps, dates. It does not copy the class of an object, and the methods live there. What arrives looks like a `Result` and can do nothing.

`JSON.stringify`, `localStorage` and every HTTP response do the same. A thread is only the closest border there is.

## Pack it, check it, unpack it

The worker packs the result into a plain object, `{ ok: true, value }` or `{ ok: false, error }`:

<<< @/../examples/worker.thread.ts#reply{2-3}

On the other side, two steps lead back to a `Result`. `isJSON` checks that it is one, and `fromJSON` builds it:

<<< @/../examples/worker.ts#receive{5-9}

What if a reply has another shape, because an old worker is still running after an update? Then the caller gets `{ type: 'Protocol' }`, with what was received. That is a better clue than an exception somewhere in a listener.

The errors make the trip as well, because they are plain objects:

<<< @/../examples/worker.thread.ts#errors

The main thread knows that 171 was too large and that 170 is the limit. A string such as `"Error: overflow"` would have to be taken apart to learn the same.

`isJSON` checks the envelope and not the letter: the type of `value` is a promise between two files of the same project. If you do not control the sender, validate the content too.

## Which answer belongs to which question?

Messages have no return value. You send one, and at some point others come in. So each call gets a number, and the function that finishes it waits in a map:

<<< @/../examples/worker.ts#call{5,7-8}

`Promise.withResolvers` returns a promise together with its `resolve`. The listener from above finds it by the number and calls it.

<ArchifyDiagram name="worker" title="Results across a worker thread" :height="680" />

## Nobody waits forever

This is where most clients of this kind have a hole. The worker crashes, no reply will ever come, and the promises in the map stay open. There is no error and no log line. The program just stops at an `await`.

A worker can go away in three ways: it throws, it exits, or you terminate it. All three end in the same method:

<<< @/../examples/worker.ts#close{3,4}

Every open call gets an answer, `WorkerFailed` or `WorkerClosed`. The first reason wins, because a crash reports an error and then an exit, and only the error says why. Later calls do not even try: `factorial` returns the same reason at once.

The client is also `AsyncDisposable`. With `await using client = …`, the worker is stopped at the end of the block, whatever happens in it.

<DocsVideo name="worker-results" title="One call gets its answer. During the next one the worker crashes, and the caller still hears back." />

## What to add for production

- **A timeout.** A worker in an endless loop does not crash, so nothing here notices it. A limit per call, or an `AbortSignal`, closes that gap.
- **More than one worker.** This client has one, and it computes one thing at a time.
- **A reason to do it at all.** Copying and waiting have a price. A factorial is not worth it: it stands here for the work that would block your main thread.

In the browser, the pattern is the same with a [Web Worker](/recipes/browser-worker). The complete files, with tests for the crash, the exit and the malformed reply, are in the [worker threads recipe](/recipes/workers).
