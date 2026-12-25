// Results across a thread boundary (worker_threads; the same applies to postMessage in browsers).
// Class instances do not survive structured clone, so the worker sends `toJSON()` and the
// client validates with `Result.isJSON` before `Result.fromJSON`.
// Shows: Promise.withResolvers for request/response correlation, `await using` for the worker.
import type { Worker } from 'node:worker_threads'

import { err, Result } from '@nandordudas/result-ts'
import type { AsyncResult, ResultJSON } from '@nandordudas/result-ts'
import type { ComputeError } from './worker.thread.ts'

export type ClientError =
  | { type: 'Protocol'; received: unknown }
  | { type: 'WorkerFailed'; cause: unknown }
  | { type: 'WorkerClosed' }

type Reply = (result: Result<number, ComputeError | ClientError>) => void

export class FactorialClient implements AsyncDisposable {
  readonly #worker: Worker
  readonly #pending = new Map<number, Reply>()
  #nextId = 0

  constructor(worker: Worker) {
    this.#worker = worker
    worker.on('message', (msg: { id: number; result: unknown }) => {
      const reply = this.#pending.get(msg.id)
      this.#pending.delete(msg.id)
      reply?.(
        Result.isJSON(msg.result)
          ? // Shape checked above; payload types are the worker's contract (same repo, same types).
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion
            Result.fromJSON(msg.result as ResultJSON<number, ComputeError>)
          : err({ type: 'Protocol', received: msg.result }),
      )
    })
    worker.on('error', cause => this.#failAll({ type: 'WorkerFailed', cause }))
  }

  factorial(n: number): AsyncResult<number, ComputeError | ClientError> {
    // withResolvers: the promise is settled later by the "message" listener, not inside an executor.
    const { promise, resolve } = Promise.withResolvers<Result<number, ComputeError | ClientError>>()
    const id = this.#nextId++
    this.#pending.set(id, resolve)
    this.#worker.postMessage({ id, n })
    return promise
  }

  #failAll(error: ClientError): void {
    for (const reply of this.#pending.values()) reply(err(error))
    this.#pending.clear()
  }

  async [Symbol.asyncDispose](): Promise<void> {
    await this.#worker.terminate()
    this.#failAll({ type: 'WorkerClosed' })
  }
}
