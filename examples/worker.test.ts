import { existsSync } from 'node:fs'
import { Worker } from 'node:worker_threads'

import { describe, expect, it } from 'vitest'

import { FactorialClient } from './worker.ts'

const realWorker = () => new Worker(new URL('./worker.thread.ts', import.meta.url))
// The thread is plain Node, not vitest: it loads the built package, like a user's worker. Requires `pnpm build`.
const built = existsSync('dist/result.js')
const evalWorker = (code: string) => new Worker(code, { eval: true })

describe('FactorialClient', () => {
  it.skipIf(!built)('round-trips Ok and tagged Errs through the thread boundary', async () => {
    await using client = new FactorialClient(realWorker())
    const [five, negative, huge, half] = await Promise.all([
      client.factorial(5),
      client.factorial(-1),
      client.factorial(171),
      client.factorial(1.5),
    ])
    expect(five.unwrap()).toBe(120)
    expect(negative.unwrapErr()).toStrictEqual({ type: 'Negative', n: -1 })
    expect(huge.unwrapErr()).toStrictEqual({ type: 'Overflow', n: 171, max: 170 })
    expect(half.unwrapErr().type).toBe('NotAnInteger')
  })

  it('malformed reply → Protocol error', async () => {
    await using client = new FactorialClient(
      evalWorker(`const { parentPort } = require("node:worker_threads");
        parentPort.on("message", ({ id }) => parentPort.postMessage({ id, result: "garbage" }));`),
    )
    expect((await client.factorial(3)).unwrapErr()).toStrictEqual({ type: 'Protocol', received: 'garbage' })
  })

  it('worker crash → WorkerFailed for pending calls', async () => {
    await using client = new FactorialClient(
      evalWorker(`require("node:worker_threads").parentPort.on("message", () => { throw new Error("boom"); });`),
    )
    const e = (await client.factorial(3)).unwrapErr()
    expect(e.type).toBe('WorkerFailed')
  })

  it('dispose → WorkerClosed for calls still in flight', async () => {
    const client = new FactorialClient(evalWorker(`require("node:worker_threads").parentPort.on("message", () => {});`))
    const pending = client.factorial(3)
    await client[Symbol.asyncDispose]()
    expect((await pending).unwrapErr()).toStrictEqual({ type: 'WorkerClosed' })
  })
})
